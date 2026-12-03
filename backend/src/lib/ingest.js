import crypto from 'node:crypto';
import { db } from '../db.js';

export const LIMITS = { sources: 100, totalChars: 300_000, sourceChars: 50_000 };
const CHUNK_SIZE = 900;
const FULL_CONTEXT_CHARS = 12_000;   // small knowledge bases are sent to the model in full

/* ---------- turning pages into text ---------- */

const ENTITIES = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'" };

export function htmlToText(html) {
  const title = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];
  const text = html
    .replace(/<(script|style|noscript|svg|head|template)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<\/(p|div|section|article|li|h[1-6]|tr|ul|ol|table|header|footer|nav|main)>|<br\s*\/?>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(nbsp|amp|lt|gt|quot|apos|#39);/g, (m) => ENTITIES[m] ?? m)
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10ffff)))
    .split('\n')
    .map((l) => l.replace(/[ \t\u00a0]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return { title: title ? title.replace(/\s+/g, ' ').trim() : '', text };
}

/* ---------- chunking ---------- */

function splitLong(paragraph) {
  const pieces = [];
  let cur = '';
  for (const sentence of paragraph.split(/(?<=[.!?])\s+/)) {
    if (sentence.length > CHUNK_SIZE) {
      if (cur) { pieces.push(cur); cur = ''; }
      for (let i = 0; i < sentence.length; i += CHUNK_SIZE) pieces.push(sentence.slice(i, i + CHUNK_SIZE));
    } else if ((cur + ' ' + sentence).length > CHUNK_SIZE) {
      pieces.push(cur);
      cur = sentence;
    } else {
      cur = cur ? cur + ' ' + sentence : sentence;
    }
  }
  if (cur) pieces.push(cur);
  return pieces;
}

export function chunkText(text) {
  const chunks = [];
  let cur = '';
  for (const p of text.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean)) {
    if (p.length > CHUNK_SIZE) {
      if (cur) { chunks.push(cur); cur = ''; }
      chunks.push(...splitLong(p));
    } else if ((cur + '\n\n' + p).length > CHUNK_SIZE) {
      chunks.push(cur);
      cur = p;
    } else {
      cur = cur ? cur + '\n\n' + p : p;
    }
  }
  if (cur) chunks.push(cur);
  return chunks;
}

/* ---------- storing ---------- */

export class LimitError extends Error {}

export function addSource(botId, { type, title, text }) {
  text = text.slice(0, LIMITS.sourceChars);
  const used = db.prepare('SELECT COUNT(*) AS n, COALESCE(SUM(char_count), 0) AS chars FROM sources WHERE bot_id = ?').get(botId);
  if (used.n >= LIMITS.sources) throw new LimitError(`You can add up to ${LIMITS.sources} sources. Delete one to add another.`);
  if (used.chars + text.length > LIMITS.totalChars) throw new LimitError('Your knowledge base is full. Delete a source to add more.');

  const id = crypto.randomUUID();
  const insertChunk = db.prepare('INSERT INTO chunks_fts (text, bot_id, source_id) VALUES (?, ?, ?)');
  db.transaction(() => {
    db.prepare('INSERT INTO sources (id, bot_id, type, title, char_count) VALUES (?, ?, ?, ?, ?)')
      .run(id, botId, type, title.slice(0, 200), text.length);
    for (const chunk of chunkText(text)) insertChunk.run(chunk, String(botId), id);
  })();
  return db.prepare('SELECT id, type, title, status, created_at FROM sources WHERE id = ?').get(id);
}

export function deleteSource(botId, sourceId) {
  return db.transaction(() => {
    const result = db.prepare('DELETE FROM sources WHERE id = ? AND bot_id = ?').run(sourceId, botId);
    if (result.changes) db.prepare('DELETE FROM chunks_fts WHERE source_id = ?').run(sourceId);
    return result.changes > 0;
  })();
}

/* ---------- finding what to tell the model ---------- */

const STOPWORDS = new Set('the and for are but not you your with what when where who how why can does did from have has had this that there their about into out our any all was were will would could should may might been being its it is in on at to of a an as be by do if or so we i me my us'.split(' '));

export function getContext(botId, question) {
  const bot = String(botId);
  const total = db.prepare('SELECT COALESCE(SUM(char_count), 0) AS n FROM sources WHERE bot_id = ?').get(botId).n;
  if (total === 0) return { text: '', hasKnowledge: false };

  let rows;
  if (total <= FULL_CONTEXT_CHARS) {
    rows = db.prepare('SELECT text FROM chunks_fts WHERE bot_id = ? ORDER BY rowid').all(bot);
  } else {
    const words = [...new Set((question.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) || []).filter((w) => !STOPWORDS.has(w)))].slice(0, 12);
    rows = words.length
      ? db.prepare('SELECT text FROM chunks_fts WHERE chunks_fts MATCH ? AND bot_id = ? ORDER BY rank LIMIT 6')
          .all(words.map((w) => `"${w}"`).join(' OR '), bot)
      : [];
  }
  return { text: rows.map((r) => r.text).join('\n\n---\n\n'), hasKnowledge: true };
}
