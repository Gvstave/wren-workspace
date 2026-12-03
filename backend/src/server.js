import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import authRoutes from './routes/auth.js';
import botRoutes from './routes/bot.js';
import dashboardRoutes from './routes/dashboard.js';
import publicRoutes from './routes/public.js';
import { startSessionCleanup } from './session.js';
import { llmMode } from './lib/llm.js';
import { fileURLToPath } from 'node:url';
import { db } from './db.js';

const PORT = process.env.PORT || 3001;
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
const isProd = process.env.NODE_ENV === 'production';

// Fail at startup, not later, if production is set up in an unsafe way.
if (isProd) {
  if (!process.env.FRONTEND_ORIGIN) {
    console.error('FRONTEND_ORIGIN must be set in production, for example https://wren.example.com');
    process.exit(1);
  }
  if (!/^https:\/\/[^/]+$/.test(FRONTEND_ORIGIN)) {
    console.error('FRONTEND_ORIGIN must be an https address with no path or trailing slash.');
    process.exit(1);
  }
}

const app = express();
if (isProd) app.set('trust proxy', 1);   // behind a reverse proxy, so rate limits see the real client IP

// Widget routes are read by other websites, so their responses must not be blocked cross-origin.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

/* ---------- the widget script customers put on their sites ---------- */
const widgetFile = fileURLToPath(new URL('../public/widget.js', import.meta.url));
app.get('/widget.js', (req, res) => {
  res.set('Cache-Control', 'public, max-age=300');   // 5 minutes, so fixes reach sites quickly
  res.type('application/javascript').sendFile(widgetFile);
});

/* ---------- public widget API (any website, identified by API key) ---------- */
app.use('/v1', publicRoutes);

/* ---------- dashboard API (logged-in users, our own frontend only) ---------- */
app.use('/api', cors({ origin: FRONTEND_ORIGIN, credentials: true }));
app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: 'draft-7', legacyHeaders: false }));

// Browsers always send Origin on POST/PUT/DELETE, so reject any that don't come from our own frontend.
app.use('/api', (req, res, next) => {
  const unsafe = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  const origin = req.get('origin');
  if (unsafe && origin && origin !== FRONTEND_ORIGIN) return res.status(403).json({ message: 'Request blocked.' });
  next();
});

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api', botRoutes);
app.use('/api', dashboardRoutes);
app.use('/api', (req, res) => res.status(404).json({ message: 'Not found.' }));

// Last resort: never leak internals to the client.
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON.' });
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(413).json({ message: 'Files must be under 5 MB.' });
  if (err.name === 'MulterError') return res.status(400).json({ message: 'Could not read that upload.' });
  console.error(err);
  res.status(500).json({ message: 'Something went wrong on our side. Please try again.' });
});

startSessionCleanup();

process.on('unhandledRejection', (err) => console.error('Unhandled rejection:', err));

const server = app.listen(PORT, () => {
  console.log(`Wren API listening on http://localhost:${PORT}`);
  if (llmMode() === 'dev') {
    console.warn(isProd
      ? 'WARNING: ANTHROPIC_API_KEY is not set, so chat is running in dev mode (no AI) in production.'
      : 'ANTHROPIC_API_KEY is not set: chat replies run in dev mode (no AI).');
  }
});

// When the host restarts or updates the app it sends SIGTERM. Finish current requests and
// close the database cleanly so no data is left half-written.
function shutdown(signal) {
  console.log(`${signal} received, shutting down...`);
  server.close(() => {
    db.close();
    console.log('Stopped cleanly.');
    process.exit(0);
  });
  server.closeIdleConnections?.();
  setTimeout(() => process.exit(1), 10_000).unref();   // give up after 10 seconds
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
