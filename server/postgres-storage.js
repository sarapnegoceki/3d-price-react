import { randomUUID } from "node:crypto";
import session from "express-session";
import { Pool } from "pg";

const schema = `
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    google_sub TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL,
    name TEXT NOT NULL,
    plan TEXT NOT NULL DEFAULT 'free',
    created_at TIMESTAMPTZ NOT NULL,
    last_login_at TIMESTAMPTZ NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    data JSONB NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL
  );
  CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
  CREATE TABLE IF NOT EXISTS workspaces (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    data JSONB NOT NULL,
    version BIGINT NOT NULL CHECK (version > 0 AND version <= 9007199254740991),
    updated_at TIMESTAMPTZ NOT NULL
  );
`;

class PostgresSessionStore extends session.Store {
  constructor(pool) {
    super();
    this.pool = pool;
  }
  get(id, callback) {
    this.pool
      .query("SELECT data FROM sessions WHERE id = $1 AND expires_at > NOW()", [
        id,
      ])
      .then(({ rows }) => callback(null, rows[0]?.data || null), callback);
  }
  set(id, data, callback = () => {}) {
    this.pool
      .query(
        `INSERT INTO sessions (id, data, expires_at) VALUES ($1, $2::jsonb, $3)
      ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data, expires_at = EXCLUDED.expires_at`,
        [id, JSON.stringify(data), new Date(data.cookie.expires)],
      )
      .then(() => callback(null), callback);
  }
  destroy(id, callback = () => {}) {
    this.pool
      .query("DELETE FROM sessions WHERE id = $1", [id])
      .then(() => callback(null), callback);
  }
  touch(id, data, callback = () => {}) {
    this.pool
      .query("UPDATE sessions SET expires_at = $2 WHERE id = $1", [
        id,
        new Date(data.cookie.expires),
      ])
      .then(() => callback(null), callback);
  }
}

const workspaceResult = (row) =>
  row
    ? {
        settings: row.data,
        version: Number(row.version),
        updatedAt: new Date(row.updated_at).toISOString(),
      }
    : null;

export async function createPostgresStorage({
  connectionString,
  pool,
  logger = console,
}) {
  const url = connectionString ? new URL(connectionString) : null;
  if (url && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))
    url.searchParams.set("sslmode", "verify-full");
  const database =
    pool ||
    new Pool({
      connectionString: url?.href,
      max: 5,
      connectionTimeoutMillis: 10000,
      idleTimeoutMillis: 30000,
      query_timeout: 15000,
      enableChannelBinding: true,
    });
  // Never log connection errors, which can contain infrastructure details.
  database.on("error", () => logger.error("Conexão PostgreSQL interrompida."));
  let client;
  try {
    client = await database.connect();
    await client.query("BEGIN");
    // Serialize idempotent initialization across overlapping Render deploys.
    await client.query("SELECT pg_advisory_xact_lock(32791651)");
    await client.query(schema);
    await client.query("DELETE FROM sessions WHERE expires_at <= NOW()");
    await client.query("COMMIT");
  } catch (error) {
    if (client) await client.query("ROLLBACK").catch(() => {});
    client?.release();
    client = null;
    await database.end();
    throw error;
  } finally {
    client?.release();
  }
  const timer = setInterval(
    () => {
      database
        .query("DELETE FROM sessions WHERE expires_at <= NOW()")
        .catch(() =>
          logger.error("Não foi possível remover sessões expiradas."),
        );
    },
    15 * 60 * 1000,
  );
  timer.unref();
  return {
    sessionStore: new PostgresSessionStore(database),
    async health() {
      await database.query("SELECT 1");
    },
    async upsertUser(profile) {
      const result = await database.query(
        `
        INSERT INTO users (id, google_sub, email, name, created_at, last_login_at)
        VALUES ($1, $2, $3, $4, NOW(), NOW())
        ON CONFLICT (google_sub) DO UPDATE SET
          email = EXCLUDED.email, name = EXCLUDED.name, last_login_at = EXCLUDED.last_login_at
        RETURNING id, email, name, plan`,
        [randomUUID(), profile.sub, profile.email, profile.name],
      );
      return result.rows[0];
    },
    async getUser(id) {
      const result = await database.query(
        "SELECT id, email, name, plan FROM users WHERE id = $1",
        [id],
      );
      return result.rows[0] || null;
    },
    async getWorkspace(userId) {
      const result = await database.query(
        "SELECT data, version, updated_at FROM workspaces WHERE user_id = $1",
        [userId],
      );
      return workspaceResult(result.rows[0]);
    },
    async saveWorkspace(userId, settings, version) {
      const result =
        version === 0
          ? await database.query(
              `INSERT INTO workspaces (user_id, data, version, updated_at)
            VALUES ($1, $2::jsonb, 1, NOW()) ON CONFLICT (user_id) DO NOTHING
            RETURNING version, updated_at`,
              [userId, JSON.stringify(settings)],
            )
          : await database.query(
              `UPDATE workspaces SET data = $2::jsonb, version = version + 1, updated_at = NOW()
            WHERE user_id = $1 AND version = $3 RETURNING version, updated_at`,
              [userId, JSON.stringify(settings), version],
            );
      const row = result.rows[0];
      return row
        ? {
            version: Number(row.version),
            updatedAt: new Date(row.updated_at).toISOString(),
          }
        : null;
    },
    async close() {
      clearInterval(timer);
      await database.end();
    },
  };
}
