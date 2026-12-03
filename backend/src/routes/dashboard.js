import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { db } from '../db.js';
import { requireAuth } from '../session.js';
import {
  getBotByUser, getSettings, saveAppearance, saveDomains, appearanceSchema,
  normalizeDomain, isValidDomain,
} from '../lib/settings.js';
import { addSource, deleteSource, htmlToText, LimitError } from '../lib/ingest.js';
import { fetchPage, FetchError } from '../lib/safeFetch.js';
import { extractText, ExtractError } from '../lib/extract.js';

const router = Router();
// Every route below belongs to the logged-in user's own bot. Applied per route (not router.use)
// so that unknown /api paths still get a plain 404.
function loadBot(req, res, next) {
  req.bot = getBotByUser(req.user.id);
  if (!req.bot) return res.status(404).json({ message: 'Bot not found.' });
  next();
}
const guard = [requireAuth, loadBot];

const toIso = (sqlite) => sqlite.replace(' ', 'T') + 'Z';
const present = (s) => ({ id: s.id, type: s.type, title: s.title, status: s.status, added: toIso(s.created_at) });

/* ---------- overview ---------- */

router.get('/overview', guard, (req, res) => {
  const one = (sql) => db.prepare(sql).get(req.bot.id).n;
  getSettings(req.bot.id);   // makes sure the settings row exists
  const raw = db.prepare('SELECT appearance FROM bot_settings WHERE bot_id = ?').get(req.bot.id);
  res.json({
    apiKey: req.bot.public_key,
    customized: raw.appearance !== '{}',
    stats: {
      conversations: one('SELECT COUNT(*) AS n FROM conversations WHERE bot_id = ?'),
      sources: one('SELECT COUNT(*) AS n FROM sources WHERE bot_id = ?'),
    },
  });
});

/* ---------- appearance ---------- */

router.get('/bot/appearance', guard, (req, res) => {
  const a = getSettings(req.bot.id).appearance;
  const suggestions = [...a.suggestions];
  while (suggestions.length < 3) suggestions.push('');   // the form always shows three boxes
  res.json({ ...a, suggestions });
});

router.put('/bot/appearance', guard, (req, res) => {
  const parsed = appearanceSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
  saveAppearance(req.bot.id, parsed.data);
  res.json({ ok: true });
});

/* ---------- allowed domains ---------- */

router.get('/bot/domains', guard, (req, res) => {
  res.json({ domains: getSettings(req.bot.id).allowedDomains });
});

router.put('/bot/domains', guard, (req, res) => {
  const raw = req.body?.domains;
  if (!Array.isArray(raw) || raw.length > 20) return res.status(400).json({ message: 'Add up to 20 domains.' });

  const domains = [...new Set(raw.map(normalizeDomain).filter(Boolean))];
  const bad = domains.find((d) => !isValidDomain(d));
  if (bad) return res.status(400).json({ message: `"${bad}" is not a valid domain. Use something like example.com or *.example.com.` });

  saveDomains(req.bot.id, domains);
  res.json({ domains });
});

/* ---------- knowledge ---------- */

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

const faqSchema = z.object({
  type: z.literal('faq'),
  question: z.string().trim().min(5, 'Enter the question (at least 5 characters).').max(300),
  answer: z.string().trim().min(5, 'Enter the answer.').max(2000, 'Keep answers under 2,000 characters.'),
});
const textSchema = z.object({
  type: z.literal('text'),
  title: z.string().trim().min(2, 'Give this a short title.').max(120),
  content: z.string().trim().min(20, 'Add a little more detail (at least 20 characters).').max(10000, 'Keep it under 10,000 characters, or split it into two sources.'),
});
const urlSchema = z.object({ type: z.literal('url'), url: z.string().trim().min(1, 'Enter a link.').max(2000) });
const sourceSchema = z.discriminatedUnion('type', [faqSchema, textSchema, urlSchema]);

router.get('/knowledge', guard, (req, res) => {
  const rows = db.prepare('SELECT id, type, title, status, created_at FROM sources WHERE bot_id = ? ORDER BY created_at DESC, rowid DESC').all(req.bot.id);
  res.json({ sources: rows.map(present) });
});

router.post('/knowledge', guard, upload.single('file'), async (req, res) => {
  try {
    const botId = req.bot.id;
    let source;

    if (req.body?.type === 'file') {
      const file = req.file;
      if (!file) return res.status(400).json({ message: 'Choose a file to upload.' });
      const text = await extractText(file.originalname, file.buffer);
      source = addSource(botId, { type: 'file', title: file.originalname, text });
    } else {
      const parsed = sourceSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ message: parsed.error.issues[0].message });
      const d = parsed.data;

      if (d.type === 'faq') {
        source = addSource(botId, { type: 'faq', title: d.question, text: `Q: ${d.question}\nA: ${d.answer}` });
      } else if (d.type === 'text') {
        source = addSource(botId, { type: 'text', title: d.title, text: `${d.title}\n\n${d.content}` });
      } else {
        const page = await fetchPage(d.url);
        const { title, text } = page.isHtml ? htmlToText(page.html) : { title: '', text: page.html.trim() };
        if (text.length < 20) {
          return res.status(422).json({ message: "We couldn't find readable text on that page. It may need JavaScript to show its content." });
        }
        source = addSource(botId, { type: 'url', title: title || new URL(page.finalUrl).hostname, text });
      }
    }
    res.status(201).json({ source: present(source) });
  } catch (err) {
    if (err instanceof FetchError || err instanceof ExtractError) return res.status(422).json({ message: err.message });
    if (err instanceof LimitError) return res.status(409).json({ message: err.message });
    throw err;
  }
});

router.delete('/knowledge/:id', guard, (req, res) => {
  if (!deleteSource(req.bot.id, req.params.id)) return res.status(404).json({ message: 'Source not found.' });
  res.json({ ok: true });
});

/* ---------- conversations ---------- */

// The list shows newest first. Pass ?before=<id> to load the next page.
router.get('/conversations', guard, (req, res) => {
  const limit = 30;
  const before = Number.parseInt(req.query.before, 10);
  const rows = db.prepare(`
    SELECT c.id, c.created_at,
      (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = c.id) AS message_count,
      (SELECT content FROM messages m WHERE m.conversation_id = c.id AND m.role = 'user' ORDER BY m.id LIMIT 1) AS first_message,
      (SELECT MAX(created_at) FROM messages m WHERE m.conversation_id = c.id) AS last_at
    FROM conversations c
    WHERE c.bot_id = ? ${Number.isInteger(before) ? 'AND c.id < ?' : ''}
      AND EXISTS (SELECT 1 FROM messages m WHERE m.conversation_id = c.id)
    ORDER BY c.id DESC
    LIMIT ?
  `).all(...[req.bot.id, ...(Number.isInteger(before) ? [before] : []), limit]);

  res.json({
    conversations: rows.map((r) => ({
      id: r.id,
      startedAt: toIso(r.created_at),
      lastAt: toIso(r.last_at),
      messageCount: r.message_count,
      preview: (r.first_message || '').slice(0, 120),
    })),
    nextBefore: rows.length === limit ? rows[rows.length - 1].id : null,
  });
});

function ownConversation(botId, id) {
  return db.prepare('SELECT id, created_at FROM conversations WHERE id = ? AND bot_id = ?').get(id, botId);
}

router.get('/conversations/:id', guard, (req, res) => {
  const convo = ownConversation(req.bot.id, Number(req.params.id));
  if (!convo) return res.status(404).json({ message: 'Conversation not found.' });
  const messages = db.prepare('SELECT role, content, created_at FROM messages WHERE conversation_id = ? ORDER BY id').all(convo.id);
  res.json({
    id: convo.id,
    startedAt: toIso(convo.created_at),
    messages: messages.map((m) => ({ role: m.role, content: m.content, at: toIso(m.created_at) })),
  });
});

// Visitors may share personal details in chat, so owners can delete a conversation for good.
router.delete('/conversations/:id', guard, (req, res) => {
  const convo = ownConversation(req.bot.id, Number(req.params.id));
  if (!convo) return res.status(404).json({ message: 'Conversation not found.' });
  db.prepare('DELETE FROM conversations WHERE id = ?').run(convo.id);   // messages are removed with it
  res.json({ ok: true });
});

export default router;
