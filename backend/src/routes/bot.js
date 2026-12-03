import crypto from 'node:crypto';
import { Router } from 'express';
import { db } from '../db.js';
import { requireAuth } from '../session.js';

const router = Router();

router.post('/keys/regenerate', requireAuth, (req, res) => {
  const bot = db.prepare('SELECT id FROM bots WHERE user_id = ?').get(req.user.id);
  if (!bot) return res.status(404).json({ message: 'Bot not found.' });
  const apiKey = `pk_live_${crypto.randomBytes(16).toString('hex')}`;
  db.prepare('UPDATE bots SET public_key = ? WHERE id = ?').run(apiKey, bot.id);
  res.json({ apiKey });
});

export default router;
