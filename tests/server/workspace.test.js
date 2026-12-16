import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import request from "supertest";
import { defaults } from "../../shared/workspace.js";
import { createApp } from "../../server/app.js";
import { loadConfig } from "../../server/config.js";
import { createStorage } from "../../server/storage.js";

const config = loadConfig({
  SESSION_SECRET: "workspace-tests-only-secret-at-least-32-bytes",
  GOOGLE_CLIENT_ID: "workspace-test.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: "test-only",
});
const content = (name) => ({
  ...defaults(),
  companyName: name,
  quotes: [
    {
      id: "quote-1",
      name,
      qty: 1,
      cost: 10,
      sale: 20,
      profit: 10,
      items: [
        { name, qty: 1, unit: 20, sale: 20, cost: 10, profit: 10, fees: 0 },
      ],
    },
  ],
});

function fixture(t) {
  const storage = createStorage(":memory:");
  t.after(() => storage.close());
  const google = {
    async authorization(state) {
      return {
        url: `https://accounts.google.com/?state=${state}`,
        codeVerifier: "verifier",
      };
    },
    async authenticate(code) {
      return { sub: code, email: `${code}@example.com`, name: code };
    },
  };
  const app = createApp({
    config,
    storage,
    google,
    distDirectory: "/does-not-exist",
    logger: { error() {} },
  });
  async function login(name) {
    const agent = request.agent(app);
    const start = await agent.get("/api/auth/google").expect(302);
    const state = new URL(start.headers.location).searchParams.get("state");
    await agent
      .get("/api/auth/google/callback")
      .query({ code: name, state })
      .expect(303);
    const { body } = await agent.get("/api/auth/session").expect(200);
    return {
      agent,
      id: body.user.id,
      csrf: body.csrfToken,
      get: () =>
        agent.get("/api/workspace").set("X-Workspace-Owner", body.user.id),
      put: (data) =>
        agent
          .put("/api/workspace")
          .set("X-Workspace-Owner", body.user.id)
          .set("Origin", config.origin)
          .set("X-CSRF-Token", body.csrfToken)
          .send(data),
    };
  }
  return { storage, app, login };
}

test("workspace content requires authentication and cannot be read or written across accounts", async (t) => {
  const { app, login } = fixture(t);
  await request(app).get("/api/workspace").expect(401);
  await request(app)
    .put("/api/workspace")
    .send({ settings: content("intruder"), version: 0 })
    .expect(401);
  const alice = await login("alice"),
    bob = await login("bob");
  await alice
    .put({ settings: content("Alice's studio"), version: 0 })
    .expect(200);
  const own = await alice.get().expect(200);
  assert.equal(own.body.settings.companyName, "Alice's studio");
  const empty = await bob.get().expect(200);
  assert.equal(empty.body.version, 0);
  assert.deepEqual(empty.body.settings, defaults());
  await bob.agent
    .get("/api/workspace")
    .set("X-Workspace-Owner", alice.id)
    .expect(409);
  await bob.agent
    .put("/api/workspace")
    .set("X-Workspace-Owner", alice.id)
    .set("Origin", config.origin)
    .set("X-CSRF-Token", bob.csrf)
    .send({ settings: content("Overwrite attempt"), version: 1 })
    .expect(409);
  assert.equal((await alice.get()).body.settings.companyName, "Alice's studio");
});

test("workspace changes require a valid CSRF token and matching browser origin", async (t) => {
  const { login } = fixture(t);
  const account = await login("csrf-user");
  const data = { settings: content("private"), version: 0 };
  await account.agent
    .put("/api/workspace")
    .set("X-Workspace-Owner", account.id)
    .set("Origin", config.origin)
    .send(data)
    .expect(403);
  await account.agent
    .put("/api/workspace")
    .set("X-Workspace-Owner", account.id)
    .set("Origin", "https://attacker.example")
    .set("X-CSRF-Token", account.csrf)
    .send(data)
    .expect(403);
  assert.equal((await account.get()).body.version, 0);
});

test("concurrent saves use versions and never silently overwrite a newer workspace", async (t) => {
  const { login } = fixture(t);
  const account = await login("multi-tab-user");
  const first = await Promise.all([
    account.put({ version: 0, settings: content("first-tab") }),
    account.put({ version: 0, settings: content("second-tab") }),
  ]);
  assert.deepEqual(first.map((response) => response.status).sort(), [200, 409]);
  assert.equal((await account.get()).body.version, 1);
  const second = await Promise.all([
    account.put({ version: 1, settings: content("third-tab") }),
    account.put({ version: 1, settings: content("fourth-tab") }),
  ]);
  assert.deepEqual(
    second.map((response) => response.status).sort(),
    [200, 409],
  );
  const saved = (await account.get()).body;
  assert.equal(saved.version, 2);
  await account.put({ version: 1, settings: content("stale") }).expect(409);
  assert.deepEqual((await account.get()).body, saved);
});

test("invalid JSON, backups, oversized payloads and identity fields cannot replace saved content", async (t) => {
  const { login } = fixture(t);
  const account = await login("validation-user");
  await account.put({ version: 0, settings: content("valid") }).expect(200);
  for (const data of [
    { version: -1, settings: defaults() },
    { version: 1.5, settings: defaults() },
    { version: 1, settings: { ...defaults(), printers: [] } },
    { version: 1, settings: { ...defaults(), companyLogo: "javascript:bad" } },
    { version: 1, settings: defaults(), userId: "another-user", plan: "pro" },
  ])
    await account.put(data).expect(400);
  await account.agent
    .put("/api/workspace")
    .set("X-Workspace-Owner", account.id)
    .set("Origin", config.origin)
    .set("X-CSRF-Token", account.csrf)
    .set("Content-Type", "application/json")
    .send('{"broken":')
    .expect(400);
  await account
    .put({
      version: 1,
      settings: { ...defaults(), companyName: "x".repeat(5 * 1024 * 1024) },
    })
    .expect(413);
  assert.equal((await account.get()).body.settings.companyName, "valid");
  assert.equal((await account.get()).body.version, 1);
});

test("user-editable content cannot grant a paid plan and logout revokes workspace access", async (t) => {
  const { login } = fixture(t);
  const account = await login("plan-user");
  await account
    .put({
      version: 0,
      settings: { ...content("Maker"), plan: "pro", userId: "fake-id" },
    })
    .expect(200);
  const saved = (await account.get()).body;
  assert.equal(saved.settings.plan, undefined);
  assert.equal(saved.settings.userId, undefined);
  assert.equal(
    (await account.agent.get("/api/account")).body.user.plan,
    "free",
  );
  await account.agent
    .post("/api/auth/logout")
    .set("Origin", config.origin)
    .set("X-CSRF-Token", account.csrf)
    .expect(204);
  await account.get().expect(401);
  await account.put({ version: 1, settings: defaults() }).expect(401);
});

test("saved quotes and settings survive a backend restart without mixing users", (t) => {
  const directory = mkdtempSync(join(tmpdir(), "3d-price-content-"));
  const path = join(directory, "test.sqlite");
  let storage = createStorage(path);
  t.after(() => {
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  });
  const alice = storage.upsertUser({
    sub: "alice",
    email: "alice@example.com",
    name: "Alice",
  });
  const bob = storage.upsertUser({
    sub: "bob",
    email: "bob@example.com",
    name: "Bob",
  });
  storage.saveWorkspace(alice.id, content("persistent-content"), 0);
  storage.close();
  storage = createStorage(path);
  assert.deepEqual(
    storage.getWorkspace(alice.id).settings,
    content("persistent-content"),
  );
  assert.equal(storage.getWorkspace(alice.id).version, 1);
  assert.equal(storage.getWorkspace(bob.id), null);
});
