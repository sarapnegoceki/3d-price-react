import assert from "node:assert/strict";
import test from "node:test";
import request from "supertest";
import { loadConfig } from "../../server/config.js";
import { createApp } from "../../server/app.js";

const production = {
  NODE_ENV: "production",
  RENDER_EXTERNAL_URL: "https://price.onrender.com",
  DATABASE_URL:
    "postgresql://test:password@db.example.com/price?sslmode=require",
  GOOGLE_CLIENT_ID: "test-client",
  GOOGLE_CLIENT_SECRET: "test-secret",
  SESSION_SECRET: "production-test-only-random-secret-at-least-32-bytes",
  RENDER_GIT_COMMIT: "a".repeat(40),
};

test("Render config uses its HTTPS root URL, requires PostgreSQL and rejects insecure remote database URLs", () => {
  const config = loadConfig(production);
  assert.equal(config.appUrl, "https://price.onrender.com/");
  assert.equal(
    config.callbackUrl,
    "https://price.onrender.com/api/auth/google/callback",
  );
  assert.equal(config.host, "0.0.0.0");
  assert.equal(config.commit, production.RENDER_GIT_COMMIT);
  assert.throws(
    () => loadConfig({ ...production, DATABASE_URL: "" }),
    /DATABASE_URL/,
  );
  for (const databaseUrl of [
    "sqlite:///tmp/database",
    "invalid",
    "postgresql://test:password@db.example.com/price?sslmode=disable",
  ])
    assert.throws(
      () => loadConfig({ ...production, DATABASE_URL: databaseUrl }),
      /DATABASE_URL/,
    );
  assert.equal(
    loadConfig({
      DATABASE_URL: "postgresql://postgres:postgres@127.0.0.1:5432/price_test",
    }).databaseUrl.includes("127.0.0.1"),
    true,
  );
});

test("health checks verify the database and expose only the release commit", async () => {
  let ready = true;
  const app = createApp({
    config: loadConfig(production),
    storage: {
      health: async () => {
        if (!ready) throw new Error("private-database-details");
      },
    },
    google: {},
    distDirectory: "/does-not-exist",
  });
  const result = await request(app).get("/api/health").expect(200);
  assert.deepEqual(result.body, {
    status: "ok",
    commit: production.RENDER_GIT_COMMIT,
  });
  assert.equal(result.headers["cache-control"], "no-store");
  ready = false;
  const failed = await request(app).get("/api/health").expect(503);
  assert.deepEqual(failed.body, { status: "unavailable" });
});
