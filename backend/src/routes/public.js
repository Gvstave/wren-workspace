// Endpoints called by widget.js on customers' websites. No login: the bot's public key identifies it.
import { Router } from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { db } from '../db.js';
import { getSettings, originAllowed } from '../lib/settings.js';
import { getContext } from '../lib/ingest.js';
import { generateReply } from '../lib/llm.js';

const router = Router();
const DAILY_LIMIT = Number(process.env.DAILY_MESSAGE_LIMIT || 300);

// Any website may call these routes, so CORS is open here. The real check is
// the allowed-domains list inside requireBot below.
router.use(cors({ origin: true, methods: ['GET', 'POST', 'OPTIONS'], allowedHeaders: ['Content-Type', 'X-Wren-Key'], maxAge: 600 }));

const limiter = (limit) => rateLimit({
  windowMs: 60 * 1000,
  limit,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { message: 'You are sending messages too quickly. Please wait a moment.' },
});

function requireBot(req, res, next) {
  const key = req.get('x-wren-key');
  const bot = key && db.prepare('SELECT id, public_key FROM bots WHERE public_key = ?').get(key);
  if (!bot) return res.status(401).json({ message: 'Invalid API key.' });

  const settings = getSettings(bot.id);
  if (!originAllowed(req.get('origin'), settings.allowedDomains)) {
    return res.status(403).json({ message: 'This website is not allowed to use this assistant.' });
  }
  req.bot = bot;
  req.settings = settings;
  next();
}

router.get('/widget/config', limiter(60), requireBot, (req, res) => {
  const a = req.settings.appearance;
  res.json({
    name: a.name,
    greeting: a.greeting,
    color: a.color,
    position: a.position,
    branding: a.branding,
    suggestions: a.suggestions.filter(Boolean),
    privacyUrl: a.privacyUrl || '',
  });
});

router.post('/chat', limiter(20), requireBot, async (req, res) => {
  const { sessionId } = req.body || {};
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

  if (typeof sessionId !== 'string' || !/^[A-Za-z0-9-]{8,64}$/.test(sessionId)) {
    return res.status(400).json({ message: 'Invalid session.' });
  }
  if (!message || message.length > 500) {
    return res.status(400).json({ message: 'Messages must be between 1 and 500 characters.' });
  }

  // A daily cap per bot keeps a leaked key from running up your AI bill.
  const today = db.prepare(`
    SELECT COUNT(*) AS n FROM messages m JOIN conversations c ON c.id = m.conversation_id
    WHERE c.bot_id = ? AND m.role = 'user' AND m.created_at >= datetime('now', '-1 day')
  `).get(req.bot.id).n;
  if (today >= DAILY_LIMIT) {
    return res.status(429).json({ message: 'This assistant is very busy right now. Please contact the business directly.' });
  }

  db.prepare('INSERT OR IGNORE INTO conversations (bot_id, session_id) VALUES (?, ?)').run(req.bot.id, sessionId);
  const convo = db.prepare('SELECT id FROM conversations WHERE bot_id = ? AND session_id = ?').get(req.bot.id, sessionId);

  // History comes from our database, never from the browser, so visitors cannot forge earlier turns.
  const history = db.prepare('SELECT role, content FROM messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 10').all(convo.id).reverse();
  db.prepare("INSERT INTO messages (conversation_id, role, content) VALUES (?, 'user', ?)").run(convo.id, message);

  try {
    const { text: context } = getContext(req.bot.id, message);
    const reply = await generateReply({ botName: req.settings.appearance.name, context, history, message });
    db.prepare("INSERT INTO messages (conversation_id, role, content) VALUES (?, 'assistant', ?)").run(convo.id, reply);
    res.json({ reply });
  } catch (err) {
    console.error('Chat failed:', err.message);
    res.status(502).json({ message: 'The assistant is unavailable right now. Please try again shortly.' });
  }
});

export default router;
