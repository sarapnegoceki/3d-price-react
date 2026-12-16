import { randomUUID } from "node:crypto";
import { mkdirSync, chmodSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import session from "express-session";

class SqliteSessionStore extends session.Store {
  constructor(database) {
    super();
    this.database = database;
  }
  get(sid, callback) {
    try {
      const row = this.database
        .prepare("SELECT data FROM sessions WHERE id = ? AND expires_at > ?")
        .get(sid, Date.now());
      callback(null, row ? JSON.parse(row.data) : null);
    } catch (error) {
      callback(error);
    }
  }
  set(sid, data, callback = () => {}) {
    try {
      this.database
        .prepare(
          `INSERT INTO sessions (id, data, expires_at) VALUES (?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET data = excluded.data, expires_at = excluded.expires_at`,
        )
        .run(
          sid,
          JSON.stringify(data),
          new Date(data.cookie.expires).getTime(),
        );
      callback(null);
    } catch (error) {
      callback(error);
    }
  }
  destroy(sid, callback = () => {}) {
    try {
      this.database.prepare("DELETE FROM sessions WHERE id = ?").run(sid);
      callback(null);
    } catch (error) {
      callback(error);
    }
  }
  touch(sid, data, callback = () => {}) {
    try {
      this.database
        .prepare("UPDATE sessions SET expires_at = ? WHERE id = ?")
        .run(new Date(data.cookie.expires).getTime(), sid);
      callback(null);
    } catch (error) {
      callback(error);
    }
  }
}

export function createStorage(filename) {
  if (filename !== ":memory:")
    mkdirSync(dirname(resolve(filename)), { recursive: true, mode: 0o700 });
  const database = new DatabaseSync(filename);
  if (filename !== ":memory:") chmodSync(filename, 0o600);
  database.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      google_sub TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL,
      name TEXT NOT NULL,
      plan TEXT NOT NULL DEFAULT 'free',
      created_at TEXT NOT NULL,
      last_login_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      expires_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
    CREATE TABLE IF NOT EXISTS workspaces (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      data TEXT NOT NULL,
      version INTEGER NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  const prune = () =>
    database
      .prepare("DELETE FROM sessions WHERE expires_at <= ?")
      .run(Date.now());
  prune();
  const timer = setInterval(prune, 15 * 60 * 1000);
  timer.unref();
  return {
    sessionStore: new SqliteSessionStore(database),
    health() {
      database.prepare("SELECT 1").get();
    },
    upsertUser(profile) {
      const now = new Date().toISOString();
      database
        .prepare(
          `INSERT INTO users (id, google_sub, email, name, created_at, last_login_at)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(google_sub) DO UPDATE SET
          email = excluded.email, name = excluded.name, last_login_at = excluded.last_login_at`,
        )
        .run(randomUUID(), profile.sub, profile.email, profile.name, now, now);
      return database
        .prepare("SELECT id, email, name, plan FROM users WHERE google_sub = ?")
        .get(profile.sub);
    },
    getUser(id) {
      return (
        database
          .prepare("SELECT id, email, name, plan FROM users WHERE id = ?")
          .get(id) || null
      );
    },
    getWorkspace(userId) {
      const row = database
        .prepare(
          "SELECT data, version, updated_at FROM workspaces WHERE user_id = ?",
        )
        .get(userId);
      return row
        ? {
            settings: JSON.parse(row.data),
            version: row.version,
            updatedAt: row.updated_at,
          }
        : null;
    },
    saveWorkspace(userId, settings, version) {
      const updatedAt = new Date().toISOString();
      const data = JSON.stringify(settings);
      // A single conditional statement prevents one tab from overwriting another.
      const result =
        version === 0
          ? database
              .prepare(
                `INSERT INTO workspaces (user_id, data, version, updated_at)
            VALUES (?, ?, 1, ?) ON CONFLICT(user_id) DO NOTHING`,
              )
              .run(userId, data, updatedAt)
          : database
              .prepare(
                `UPDATE workspaces SET data = ?, version = version + 1, updated_at = ?
            WHERE user_id = ? AND version = ?`,
              )
              .run(data, updatedAt, userId, version);
      return result.changes ? { version: version + 1, updatedAt } : null;
    },
    close() {
      clearInterval(timer);
      database.close();
    },
  };
}
