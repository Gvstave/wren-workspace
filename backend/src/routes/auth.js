import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { db } from '../db.js';
import { clearSession, createSession } from '../session.js';

const router = Router();
const credentials = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  email: z.string().trim().email().transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(200),
});

router.post('/signup', (req, res) => {
  const parsed = credentials.safeParse(req.body);
  if (!parsed.success || !parsed.data.name) return res.status(400).json({ message: 'Enter your name, email and a password of at least 8 characters.' });
  try {
    const user = db.transaction(() => {
      const result = db.prepare('INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)').run(
        parsed.data.email, parsed.data.name, bcrypt.hashSync(parsed.data.password, 12),
      );
      const publicKey = `pk_live_${crypto.randomBytes(16).toString('hex')}`;
      db.prepare('INSERT INTO bots (user_id, public_key) VALUES (?, ?)').run(result.lastInsertRowid, publicKey);
      return { id: result.lastInsertRowid, email: parsed.data.email, name: parsed.data.name };
    })();
    createSession(user.id, res);
    res.status(201).json({ user });
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ message: 'That email is already registered.' });
    throw error;
  }
});

router.post('/login', (req, res) => {
  const parsed = credentials.omit({ name: true }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Enter a valid email and password.' });
  const user = db.prepare('SELECT id, email, name, password_hash FROM users WHERE email = ?').get(parsed.data.email);
  if (!user || !bcrypt.compareSync(parsed.data.password, user.password_hash)) return res.status(401).json({ message: 'Invalid email or password.' });
  createSession(user.id, res);
  res.json({ user: { id: user.id, email: user.email, name: user.name } });
});

router.post('/logout', (req, res) => {
  clearSession(req, res);
  res.status(204).end();
});

export default router;
