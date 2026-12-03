// Starts the API against a throwaway database and a fake Anthropic server, then checks every route.
// Run with:  npm test
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';

const PORT = 3055, FAKE_PORT = 4010, BASE = `http://localhost:${PORT}`;
const DB = '/tmp/wren-test.db';
for (const f of [DB, DB + '-wal', DB + '-shm']) fs.rmSync(f, { force: true });

let passed = 0, failed = 0;
const check = (name, ok, extra = '') => { ok ? passed++ : failed++; console.log(`${ok ? '  ok ' : 'FAIL '} ${name}${ok ? '' : '  ' + extra}`); };

/* ----- fake Anthropic API ----- */
let lastCall = null;
const fake = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    lastCall = { headers: req.headers, body: JSON.parse(body) };
    if (JSON.stringify(lastCall.body.messages).includes('FAILPLEASE')) { res.writeHead(500); return res.end('boom'); }
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '', signature: 'x' }, { type: 'text', text: 'Fake reply' }] }));
  });
});
await new Promise((r) => fake.listen(FAKE_PORT, r));

/* ----- the API under test ----- */
const server = spawn('node', ['src/server.js'], {
  env: { ...process.env, PORT, DATABASE_FILE: DB, NODE_ENV: 'development', FRONTEND_ORIGIN: 'http://localhost:5173',
    ANTHROPIC_API_KEY: 'test-key', ANTHROPIC_API_URL: `http://localhost:${FAKE_PORT}/v1/messages`, DAILY_MESSAGE_LIMIT: '10' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
server.stderr.on('data', (d) => process.stderr.write(d));
await new Promise((resolve) => server.stdout.on('data', (d) => String(d).includes('listening') && resolve()));

const ORIGIN = 'http://localhost:5173';
async function call(method, path, { body, cookie, origin = ORIGIN, headers = {}, form } = {}) {
  const h = { ...headers };
  if (cookie) h.cookie = cookie;
  if (origin) h.origin = origin;
  let payload;
  if (form) payload = form; else if (body) { h['content-type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch(BASE + path, { method, headers: h, body: payload });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json, setCookie: res.headers.getSetCookie?.() || [] };
}
const signup = async (email) => {
  const r = await call('POST', '/api/auth/signup', { body: { name: 'Test User', email, password: 'correct-horse-9' } });
  return r.setCookie[0].split(';')[0];
};
const widget = (key, extra = {}) => ({ 'x-wren-key': key, ...extra });

try {
  console.log('\nAccess control');
  check('knowledge needs login', (await call('GET', '/api/knowledge')).status === 401);
  check('unknown /api path is 404', (await call('GET', '/api/nope')).status === 404);

  const cookie = await signup('owner@example.com');
  const cookie2 = await signup('other@example.com');
  const { json: ov } = await call('GET', '/api/overview', { cookie });
  const KEY = ov.apiKey;
  check('overview returns key and stats', /^pk_live_[0-9a-f]{32}$/.test(KEY) && ov.stats.sources === 0 && ov.customized === false);
  const wj = await fetch(BASE + '/widget.js', { headers: { origin: 'https://customer-site.test' } });
  const wjText = await wj.text();
  check('widget.js is served as JavaScript', wj.status === 200 && wj.headers.get('content-type').includes('javascript') && wjText.includes('__wrenLoaded'));
  check('widget.js can be loaded from other sites', wj.headers.get('cross-origin-resource-policy') === 'cross-origin');

  console.log('\nAppearance');
  const a1 = await call('GET', '/api/bot/appearance', { cookie });
  check('defaults with 3 suggestion boxes', a1.json.suggestions.length === 3 && a1.json.color === '#000000');
  check('bad color rejected', (await call('PUT', '/api/bot/appearance', { cookie, body: { ...a1.json, color: 'red' } })).status === 400);
  check('too many suggestions rejected', (await call('PUT', '/api/bot/appearance', { cookie, body: { ...a1.json, suggestions: ['a', 'b', 'c', 'd'] } })).status === 400);
  const saved = { ...a1.json, name: 'Bakery Bot', color: '#4f46e5', position: 'left', suggestions: ['Opening hours?', '', ''] };
  check('valid appearance saves', (await call('PUT', '/api/bot/appearance', { cookie, body: saved })).status === 200);
  check('overview notices customised appearance', (await call('GET', '/api/overview', { cookie })).json.customized === true);
  const a2 = await call('GET', '/api/bot/appearance', { cookie });
  check('saved appearance read back', a2.json.name === 'Bakery Bot' && a2.json.position === 'left');
  check("other user's appearance untouched", (await call('GET', '/api/bot/appearance', { cookie: cookie2 })).json.name === 'Wren Assistant');

  console.log('\nKnowledge');
  const faq = await call('POST', '/api/knowledge', { cookie, body: { type: 'faq', question: 'What are your opening hours?', answer: 'We are open Monday to Saturday, 8am to 5pm.' } });
  check('add FAQ', faq.status === 201 && faq.json.source.type === 'faq' && faq.json.source.status === 'ready');
  check('add text', (await call('POST', '/api/knowledge', { cookie, body: { type: 'text', title: 'Delivery', content: 'We deliver within 10km of the shop for a flat fee of 30 kwacha.' } })).status === 201);
  check('short text rejected', (await call('POST', '/api/knowledge', { cookie, body: { type: 'text', title: 'x', content: 'short' } })).status === 400);
  const f = new FormData(); f.append('type', 'file'); f.append('file', new Blob(['Our shop is at Cairo Road, next to the bus station. Parking is free.']), 'location.txt');
  check('upload .txt file', (await call('POST', '/api/knowledge', { cookie, form: f })).status === 201);
  const f2 = new FormData(); f2.append('type', 'file'); f2.append('file', new Blob(['%PDF-1.4 fake']), 'menu.pdf');
  check('PDF upload refused with a clear message', (await call('POST', '/api/knowledge', { cookie, form: f2 })).status === 422);
  const f3 = new FormData(); f3.append('type', 'file'); f3.append('file', new Blob([new Uint8Array(6 * 1024 * 1024)]), 'big.txt');
  check('file over 5 MB refused', (await call('POST', '/api/knowledge', { cookie, form: f3 })).status === 413);

  console.log('\nLinks the server must refuse to fetch');
  for (const url of ['http://127.0.0.1:3055/api/health', 'http://localhost/', 'http://169.254.169.254/latest/meta-data/', 'http://[::1]/', 'http://10.0.0.1/', 'http://2130706433/', 'http://[::ffff:127.0.0.1]/', 'ftp://example.com/file', 'http://user:pw@example.com/', 'https://example.com:8443/']) {
    const r = await call('POST', '/api/knowledge', { cookie, body: { type: 'url', url } });
    check(`blocks ${url}`, r.status === 422, `${r.status} ${JSON.stringify(r.json)}`);
  }
  const live = await call('POST', '/api/knowledge', { cookie, body: { type: 'url', url: 'https://github.com' } });
  console.log(`  info fetching a real public page: ${live.status} ${JSON.stringify(live.json).slice(0, 110)}`);
  if (live.status === 201) await call('DELETE', `/api/knowledge/${live.json.source.id}`, { cookie });

  const list = await call('GET', '/api/knowledge', { cookie });
  check('list shows 3 sources', list.json.sources.length === 3);
  const victim = list.json.sources[0].id;
  check("another user cannot delete my source", (await call('DELETE', `/api/knowledge/${victim}`, { cookie: cookie2 })).status === 404);
  check('owner deletes a source', (await call('DELETE', `/api/knowledge/${victim}`, { cookie })).status === 200);
  check('delete twice gives 404', (await call('DELETE', `/api/knowledge/${victim}`, { cookie })).status === 404);

  console.log('\nAllowed domains');
  check('invalid domain rejected', (await call('PUT', '/api/bot/domains', { cookie, body: { domains: ['not a domain'] } })).status === 400);
  const d = await call('PUT', '/api/bot/domains', { cookie, body: { domains: ['https://www.Example.com/page', '*.shop.com', 'example.com'] } });
  check('domains normalized and de-duplicated', JSON.stringify(d.json.domains) === JSON.stringify(['www.example.com', '*.shop.com', 'example.com']), JSON.stringify(d.json));

  console.log('\nWidget config');
  const cfg = (o, k = KEY) => call('GET', '/v1/widget/config', { origin: o, headers: widget(k) });
  check('bad key -> 401', (await cfg('https://example.com', 'pk_live_nope')).status === 401);
  check('allowed origin -> 200', (await cfg('https://www.example.com')).status === 200);
  check('subdomain wildcard -> 200', (await cfg('https://a.b.shop.com')).status === 200);
  check('other origin -> 403', (await cfg('https://evil.com')).status === 403);
  check('lookalike origin -> 403', (await cfg('https://example.com.evil.com')).status === 403);
  check('no origin -> 403 when list is set', (await cfg(null)).status === 403);
  const c = await cfg('https://example.com');
  check('config has appearance, no empty suggestions', c.json.name === 'Bakery Bot' && c.json.suggestions.length === 1 && !('allowed_domains' in c.json));
  await call('PUT', '/api/bot/domains', { cookie, body: { domains: [] } });
  check('empty list allows any site', (await cfg('https://anything.test')).status === 200);

  console.log('\nChat');
  const chat = (message, sessionId = 'session-aaaa-1', k = KEY, o = 'https://anything.test') => call('POST', '/v1/chat', { origin: o, headers: widget(k), body: { sessionId, message } });
  const r1 = await chat('What are your opening hours?');
  check('reply comes back', r1.status === 200 && r1.json.reply === 'Fake reply', JSON.stringify(r1.json));
  check('API key and version sent', lastCall.headers['x-api-key'] === 'test-key' && lastCall.headers['anthropic-version'] === '2023-06-01');
  check('model, effort set; no sampling params', lastCall.body.model === 'claude-haiku-5-5' && lastCall.body.output_config?.effort === 'low' && !('temperature' in lastCall.body) && !('top_p' in lastCall.body));
  check('business info is in the system prompt', lastCall.body.system.includes('Monday to Saturday') && lastCall.body.system.includes('flat fee'));
  check('deleted source is no longer used', !lastCall.body.system.includes('Cairo Road'));
  check('ends with a user turn', lastCall.body.messages.at(-1).role === 'user');
  await chat('And do you deliver?');
  check('history sent from the server', lastCall.body.messages.length === 3 && lastCall.body.messages[1].role === 'assistant');
  check('bad session id -> 400', (await chat('hi', 'x')).status === 400);
  check('empty message -> 400', (await chat('   ')).status === 400);
  check('501-char message -> 400', (await chat('a'.repeat(501))).status === 400);
  check('chat with bad key -> 401', (await chat('hi', 'session-aaaa-1', 'pk_live_nope')).status === 401);

  // Large knowledge base: only matching chunks should reach the model.
  const filler = (word) => Array.from({ length: 40 }, (_, i) => `Paragraph ${i} about ${word}. `.repeat(3)).join('\n\n').slice(0, 4800);
  await call('POST', '/api/knowledge', { cookie, body: { type: 'text', title: 'Catering', content: filler('catering platters') } });
  await call('POST', '/api/knowledge', { cookie, body: { type: 'text', title: 'Parking', content: filler('xylophone lessons') } });
  await call('POST', '/api/knowledge', { cookie, body: { type: 'text', title: 'Refunds', content: filler('refund policy') } });
  await chat('Do you offer catering platters?', 'session-bbbb-2');
  check('large knowledge base: relevant chunks only', lastCall.body.system.includes('catering platters') && !lastCall.body.system.includes('xylophone'));

  const r502 = await chat('FAILPLEASE', 'session-cccc-3');
  check('AI failure -> 502 with friendly message', r502.status === 502 && !JSON.stringify(r502.json).includes('boom'), JSON.stringify(r502.json));

  let hit = null;
  for (let i = 0; i < 12 && !hit; i++) { const r = await chat(`question ${i}`, 'session-dddd-4'); if (r.status === 429) hit = i; }
  check('daily cap stops chat (limit 10)', hit !== null);
  const ov2 = await call('GET', '/api/overview', { cookie });
  check('overview counts conversations', ov2.json.stats.conversations === 4, JSON.stringify(ov2.json.stats));

  console.log('\nConversations');
  check('conversations need login', (await call('GET', '/api/conversations')).status === 401);
  const cl = await call('GET', '/api/conversations', { cookie });
  check('lists the 4 conversations, newest first', cl.json.conversations.length === 4 && cl.json.conversations[0].id > cl.json.conversations[3].id, JSON.stringify(cl.json).slice(0, 200));
  check('list does not leak session ids', !JSON.stringify(cl.json).includes('session-'));
  const first = cl.json.conversations.find((c) => c.preview === 'What are your opening hours?');
  check('preview is the visitor\'s first message, with a count', first && first.messageCount === 4, JSON.stringify(first));
  const det = await call('GET', `/api/conversations/${first.id}`, { cookie });
  check('transcript has both sides in order', det.json.messages.map((m) => m.role).join() === 'user,assistant,user,assistant' && det.json.messages[1].content === 'Fake reply');
  check("other users cannot read my conversations", (await call('GET', `/api/conversations/${first.id}`, { cookie: cookie2 })).status === 404);
  check("other users cannot delete my conversations", (await call('DELETE', `/api/conversations/${first.id}`, { cookie: cookie2 })).status === 404);
  check('other users see none of mine', (await call('GET', '/api/conversations', { cookie: cookie2 })).json.conversations.length === 0);
  check('owner deletes a conversation', (await call('DELETE', `/api/conversations/${first.id}`, { cookie })).status === 200);
  check('deleted conversation is gone from list and detail', (await call('GET', '/api/conversations', { cookie })).json.conversations.length === 3 && (await call('GET', `/api/conversations/${first.id}`, { cookie })).status === 404);
  console.log('\nKey rotation');
  const rot = await call('POST', '/api/keys/regenerate', { cookie });
  check('old key stops working', (await cfg('https://x.test', KEY)).status === 401);
  check('new key works', (await cfg('https://x.test', rot.json.apiKey)).status === 200);
} finally {
  server.kill();
  fake.close();
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
