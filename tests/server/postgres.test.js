import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import test from "node:test";
import request from "supertest";
import { Pool } from "pg";
import { createPostgresStorage } from "../../server/postgres-storage.js";
import { createApp } from "../../server/app.js";
import { loadConfig } from "../../server/config.js";
import { defaults } from "../../shared/workspace.js";

const testUrl = process.env.TEST_DATABASE_URL;
if (process.env.REQUIRE_POSTGRES_TESTS === "1" && !testUrl)
  throw new Error(
    "TEST_DATABASE_URL é obrigatória para os testes PostgreSQL do CI.",
  );

const enabled = { skip: !testUrl };
const profile = (sub) => ({ sub, email: sub + "@example.com", name: sub });
const content = (name) => ({ ...defaults(), companyName: name });

async function database(t) {
  const schema = "price_test_" + randomBytes(10).toString("hex");
  const admin = new Pool({ connectionString: testUrl });
  await admin.query('CREATE SCHEMA "' + schema + '"');
  let storage;
  const connect = () =>
    createPostgresStorage({
      pool: new Pool({
        connectionString: testUrl,
        options: "-c search_path=" + schema,
      }),
      logger: { error() {} },
    });
  t.after(async () => {
    try {
      await storage?.close();
      await admin.query('DROP SCHEMA "' + schema + '" CASCADE');
    } finally {
      await admin.end();
    }
  });
  storage = await connect();
  return {
    get storage() {
      return storage;
    },
    async restart() {
      await storage.close();
      storage = await connect();
    },
  };
}

const storeCall = (store, method, ...args) =>
  new Promise((resolve, reject) =>
    store[method](...args, (error, value) =>
      error ? reject(error) : resolve(value),
    ),
  );

test(
  "PostgreSQL preserves account identity and atomically rejects concurrent workspace versions",
  enabled,
  async (t) => {
    const db = await database(t);
    const alice = await db.storage.upsertUser(profile("alice"));
    const bob = await db.storage.upsertUser(profile("bob"));
    const renamed = await db.storage.upsertUser({
      ...profile("alice"),
      email: "new@example.com",
    });
    assert.equal(renamed.id, alice.id);
    assert.equal(renamed.plan, "free");
    assert.notEqual(alice.id, bob.id);
    assert.equal(await db.storage.getWorkspace(bob.id), null);
    const first = await Promise.all([
      db.storage.saveWorkspace(alice.id, content("first"), 0),
      db.storage.saveWorkspace(alice.id, content("second"), 0),
    ]);
    assert.equal(first.filter(Boolean).length, 1);
    const edits = await Promise.all([
      db.storage.saveWorkspace(alice.id, content("edit-one"), 1),
      db.storage.saveWorkspace(alice.id, content("edit-two"), 1),
    ]);
    assert.equal(edits.filter(Boolean).length, 1);
    assert.equal((await db.storage.getWorkspace(alice.id)).version, 2);
    assert.equal(await db.storage.getWorkspace(bob.id), null);
    await assert.rejects(
      db.storage.saveWorkspace("unknown-user", defaults(), 0),
      (error) => error.code === "23503",
    );
    const saved = await db.storage.getWorkspace(alice.id);
    await db.restart();
    assert.deepEqual(await db.storage.getWorkspace(alice.id), saved);
    assert.equal((await db.storage.getUser(alice.id)).email, "new@example.com");
  },
);

test(
  "PostgreSQL sessions persist across restarts, expire, renew and are destroyed",
  enabled,
  async (t) => {
    const db = await database(t);
    const valid = {
      userId: "account",
      cookie: { expires: new Date(Date.now() + 60000) },
    };
    await storeCall(db.storage.sessionStore, "set", "valid", valid);
    await storeCall(db.storage.sessionStore, "set", "expired", {
      ...valid,
      cookie: { expires: new Date(0) },
    });
    assert.equal(
      await storeCall(db.storage.sessionStore, "get", "expired"),
      null,
    );
    await db.restart();
    assert.equal(
      (await storeCall(db.storage.sessionStore, "get", "valid")).userId,
      "account",
    );
    await storeCall(db.storage.sessionStore, "touch", "valid", {
      cookie: { expires: new Date(0) },
    });
    assert.equal(
      await storeCall(db.storage.sessionStore, "get", "valid"),
      null,
    );
    await storeCall(db.storage.sessionStore, "set", "valid", valid);
    await storeCall(db.storage.sessionStore, "destroy", "valid");
    assert.equal(
      await storeCall(db.storage.sessionStore, "get", "valid"),
      null,
    );
  },
);

test(
  "PostgreSQL backs the real login and workspace API with isolation, CSRF, conflicts and logout",
  enabled,
  async (t) => {
    const db = await database(t);
    const config = loadConfig({
      SESSION_SECRET: "postgres-api-test-only-random-secret-at-least-32-bytes",
      GOOGLE_CLIENT_ID: "test-client",
      GOOGLE_CLIENT_SECRET: "test-secret",
    });
    const google = {
      async authorization(state) {
        return {
          url: "https://accounts.google.com/?state=" + state,
          codeVerifier: "verifier",
        };
      },
      async authenticate(code) {
        return profile(code);
      },
    };
    const app = createApp({
      config,
      storage: db.storage,
      google,
      distDirectory: "/does-not-exist",
    });
    const anonymous = await request(app).get("/api/auth/session").expect(200);
    assert.equal(anonymous.headers["set-cookie"], undefined);
    await request(app).get("/api/workspace").expect(401);
    async function login(name) {
      const agent = request.agent(app);
      const start = await agent.get("/api/auth/google").expect(302);
      await agent
        .get("/api/auth/google/callback")
        .query({
          state: new URL(start.headers.location).searchParams.get("state"),
          code: name,
        })
        .expect(303);
      const { user, csrfToken } = (
        await agent.get("/api/auth/session").expect(200)
      ).body;
      return { agent, user, csrfToken };
    }
    const alice = await login("alice"),
      bob = await login("bob");
    const save = (account, version) =>
      account.agent
        .put("/api/workspace")
        .set("X-Workspace-Owner", account.user.id)
        .set("Origin", config.origin)
        .set("X-CSRF-Token", account.csrfToken)
        .send({ version, settings: content("Alice") });
    await save(alice, 0).expect(200);
    await save(alice, 0).expect(409);
    await bob.agent
      .get("/api/workspace")
      .set("X-Workspace-Owner", alice.user.id)
      .expect(409);
    const own = await bob.agent
      .get("/api/workspace")
      .set("X-Workspace-Owner", bob.user.id)
      .expect(200);
    assert.deepEqual(own.body.settings, defaults());
    await alice.agent
      .put("/api/workspace")
      .set("X-Workspace-Owner", alice.user.id)
      .set("Origin", config.origin)
      .send({ version: 1, settings: defaults() })
      .expect(403);
    await alice.agent
      .post("/api/auth/logout")
      .set("Origin", config.origin)
      .set("X-CSRF-Token", alice.csrfToken)
      .expect(204);
    await alice.agent.get("/api/account").expect(401);
  },
);
