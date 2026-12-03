import crypto from 'node:crypto';
import { db } from './db.js';

const COOKIE = 'wren_session';
const TTL = 1000 * 60 * 60 * 24 * 30;

const hash = (value) => crypto.createHash('sha256').update(value).digest('hex');

export function createSession(userId, res) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
    .run(hash(token), userId, Date.now() + TTL);
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: TTL });
}

export function clearSession(req, res) {
  const token = req.cookies?.[COOKIE];
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hash(token));
  res.clearCookie(COOKIE);
}

export function requireAuth(req, res, next) {
  const token = req.cookies?.[COOKIE];
  const session = token && db.prepare(`
    SELECT users.id, users.email, users.name
    FROM sessions JOIN users ON users.id = sessions.user_id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?
  `).get(hash(token), Date.now());
  if (!session) return res.status(401).json({ message: 'Please log in.' });
  req.user = session;
  next();
}

export function startSessionCleanup() {
  setInterval(() => db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(Date.now()), 60 * 60 * 1000).unref();
}
