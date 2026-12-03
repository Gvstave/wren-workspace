import Database from 'better-sqlite3';

export const db = new Database(process.env.DATABASE_FILE || './wren.db');
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  email         TEXT NOT NULL UNIQUE,          -- always stored lowercase
  name          TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,                 -- sha256 of the cookie value, never the value itself
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL                  -- unix ms
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS bots (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  public_key TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Appearance and allowed domains are stored as JSON text: they are read and written as a whole.
CREATE TABLE IF NOT EXISTS bot_settings (
  bot_id          INTEGER PRIMARY KEY REFERENCES bots(id) ON DELETE CASCADE,
  appearance      TEXT NOT NULL DEFAULT '{}',
  allowed_domains TEXT NOT NULL DEFAULT '[]'
);

-- One row per thing the user added in the Knowledge page.
CREATE TABLE IF NOT EXISTS sources (
  id         TEXT PRIMARY KEY,
  bot_id     INTEGER NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  type       TEXT NOT NULL,                    -- faq | text | url | file
  title      TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'ready',
  char_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_sources_bot ON sources(bot_id);

-- Each source is split into small chunks and indexed for full-text search (SQLite FTS5).
-- bot_id and source_id are stored but not searched.
CREATE VIRTUAL TABLE IF NOT EXISTS chunks_fts USING fts5(
  text, bot_id UNINDEXED, source_id UNINDEXED, tokenize = 'porter unicode61'
);

CREATE TABLE IF NOT EXISTS conversations (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  bot_id     INTEGER NOT NULL REFERENCES bots(id) ON DELETE CASCADE,
  session_id TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (bot_id, session_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  conversation_id INTEGER NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  role            TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content         TEXT NOT NULL,
  created_at      TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_messages_conv ON messages(conversation_id, id);
`);
