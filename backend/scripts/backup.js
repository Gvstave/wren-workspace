// Makes a safe copy of the database (works while the app is running) and keeps the newest few.
//   Docker:  docker compose exec -T backend node scripts/backup.js
//   Plain:   node scripts/backup.js
import 'dotenv/config';
import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

const dbFile = process.env.DATABASE_FILE || './wren.db';
const dir = process.env.BACKUP_DIR || path.join(path.dirname(dbFile), 'backups');
const keep = Number(process.env.BACKUP_KEEP || 14);

fs.mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-');   // 2026-11-24-03-00
const target = path.join(dir, `wren-${stamp}.db`);

const db = new Database(dbFile, { fileMustExist: true });
await db.backup(target);   // SQLite's own online backup: consistent even while people are chatting
db.close();

// Check the copy before trusting it.
const copy = new Database(target);
copy.pragma('journal_mode = DELETE');   // makes the backup one self-contained file, no -wal or -shm leftovers
const ok = copy.pragma('integrity_check', { simple: true });
const users = copy.prepare('SELECT COUNT(*) AS n FROM users').get().n;
copy.close();
if (ok !== 'ok') {
  fs.rmSync(target);
  console.error(`Backup failed its integrity check (${ok}). Nothing was kept.`);
  process.exit(1);
}

const files = fs.readdirSync(dir).filter((f) => /^wren-.*\.db$/.test(f)).sort();
for (const f of files.slice(0, Math.max(0, files.length - keep))) fs.rmSync(path.join(dir, f));

console.log(`Backup written: ${target} (${users} users). Keeping the newest ${Math.min(files.length, keep)}.`);
