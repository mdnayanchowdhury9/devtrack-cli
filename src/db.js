'use strict';
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const os = require('os');

const DATA_DIR = path.join(os.homedir(), '.devtrack');
const DB_PATH = path.join(DATA_DIR, 'devtrack.db');

let _db = null;

function getDb() {
  if (_db) return _db;

  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    _db = new Database(DB_PATH);
    _db.pragma('journal_mode = WAL');
    _db.pragma('foreign_keys = ON');

    initSchema(_db);
    return _db;
  } catch (err) {
    console.error(chalk.red('\n  ✗ Database error:'), err.message);
    console.error(require('chalk').dim('  Try deleting:'), DB_PATH, '\n');
    process.exit(1);
  }
}

function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE COLLATE NOCASE,
      color TEXT DEFAULT '#3b82f6',
      archived INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      start_time TEXT NOT NULL,
      end_time TEXT,
      description TEXT DEFAULT '',
      created_at TEXT DEFAULT (datetime('now', 'localtime'))
    );

    CREATE INDEX IF NOT EXISTS idx_sessions_project
      ON sessions(project_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_times
      ON sessions(start_time, end_time);
  `);

  const general = db.prepare('SELECT id FROM projects WHERE name = ?').get('General');
  if (!general) {
    db.prepare('INSERT INTO projects (name, color) VALUES (?, ?)').run('General', '#6b7280');
  }
}

function closeDb() {
  if (_db) {
    _db.close();
    _db = null;
  }
}

process.on('exit', closeDb);
process.on('SIGINT', () => { closeDb(); process.exit(0); });
process.on('SIGTERM', () => { closeDb(); process.exit(0); });

module.exports = { getDb, closeDb, DATA_DIR, DB_PATH };
