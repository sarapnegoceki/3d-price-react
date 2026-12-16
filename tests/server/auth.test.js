import assert from "node:assert/strict";
import { generateKeyPairSync, sign } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import request from "supertest";
import { OAuth2Client } from "google-auth-library";
import { loadConfig } from "../../server/config.js";
import { createStorage } from "../../server/storage.js";
import { createGoogleAuth } from "../../server/auth/google.js";
import { createApp } from "../../server/app.js";

const settings = {
  APP_URL: "http://localhost:5173/3d-price-react/",
  SESSION_SECRET: "test-only-secret-with-at-least-32-random-bytes",
  GOOGLE_CLIENT_ID: "test-client.apps.googleusercontent.com",
  GOOGLE_CLIENT_SECRET: "test-client-secret",
};
const profile = {
  sub: "google-sub-123",
  email: "maker@example.com",
  name: "Maker Teste",
};

function fixture(t, overrides = {}) {
  const config = { ...loadConfig(settings), ...overrides };
  const storage = createStorage(":memory:");
  let exchanges = 0;
  let expectedNonce;
  const google = {
    async authorization(state, nonce) {
      expectedNonce = nonce;
      return {
        url: `https://accounts.google.com/o/oauth2/v2/auth?state=${state}`,
        codeVerifier: "private-pkce-verifier",
      };
    },
    async authenticate(code, verifier, nonce) {
      exchanges++;
      assert.equal(verifier, "private-pkce-verifier");
      assert.equal(nonce, expectedNonce);
      if (code === "bad-code") throw new Error("provider-secret-must-not-leak");
      return profile;
    },
  };
  const app = createApp({
    config,
    storage,
    google,
    distDirectory: "/does-not-exist",
    logger: { error() {} },
  });
  const agent = request.agent(app);
  t.after(() => storage.close());
  async function begin(target = agent) {
    const response = await target.get("/api/auth/google").expect(302);
    return {
      response,
      state: new URL(response.headers.location).searchParams.get("state"),
    };
  }
  async function login() {
    const start = await begin();
    const callback = await agent
      .get("/api/auth/google/callback")
      .query({ state: start.state, code: "valid-code" })
      .expect(303);
    assert.equal(callback.headers.location, config.appUrl);
    return {
      start,
      callback,
      session: (await agent.get("/api/auth/session").expect(200)).body,
    };
  }
  return {
    config,
    storage,
    app,
    agent,
    begin,
    login,
    exchanges: () => exchanges,
  };
}

test("anonymous sessions do not create cookies; account API requires authentication", async (t) => {
  const { agent } = fixture(t);
  const response = await agent.get("/api/auth/session").expect(200);
  assert.deepEqual(response.body, {
    user: null,
    csrfToken: null,
    googleEnabled: true,
    loginUrl: "http://localhost:5173/api/auth/google",
  });
  assert.equal(response.headers["set-cookie"], undefined);
  assert.equal(response.headers["cache-control"], "no-store");
  await agent.get("/api/account").expect(401);
});

test("login persists a free user, rotates the session ID and consumes the OAuth state", async (t) => {
  const context = fixture(t);
  const { start, callback, session } = await context.login();
  assert.notEqual(
    start.response.headers["set-cookie"][0].split(";")[0],
    callback.headers["set-cookie"][0].split(";")[0],
  );
  assert.match(callback.headers["set-cookie"][0], /HttpOnly/);
  assert.match(callback.headers["set-cookie"][0], /SameSite=Lax/);
  assert.equal(session.user.plan, "free");
  assert.equal(session.user.email, profile.email);
  assert.equal(typeof session.csrfToken, "string");
  assert.equal(session.user.google_sub, undefined);
  assert.equal(session.user.access_token, undefined);
  const account = await context.agent.get("/api/account").expect(200);
  assert.equal(account.body.user.id, session.user.id);
  const replay = await context.agent
    .get("/api/auth/google/callback")
    .query({ state: start.state, code: "valid-code" })
    .expect(303);
  assert.equal(
    new URL(replay.headers.location).searchParams.get("auth_error"),
    "expired",
  );
  assert.equal(context.exchanges(), 1);
  const again = await context.login();
  assert.equal(again.session.user.id, session.user.id);
});

test("missing, altered or foreign-browser OAuth state never reaches the provider exchange", async (t) => {
  const context = fixture(t);
  const { state } = await context.begin();
  for (const query of [
    { code: "valid-code" },
    { state: "tampered", code: "valid-code" },
    { state: [state, state], code: "valid-code" },
  ]) {
    const response = await context.agent
      .get("/api/auth/google/callback")
      .query(query)
      .expect(303);
    assert.equal(
      new URL(response.headers.location).searchParams.get("auth_error"),
      "expired",
    );
  }
  await request(context.app)
    .get("/api/auth/google/callback")
    .query({ state, code: "valid-code" })
    .expect(303);
  assert.equal(context.exchanges(), 0);
  await context.agent.get("/api/account").expect(401);
});

test("expired OAuth attempts do not authenticate", async (t) => {
  const context = fixture(t, { oauthMaxAge: 0 });
  const { state } = await context.begin();
  await context.agent
    .get("/api/auth/google/callback")
    .query({ state, code: "valid-code" })
    .expect(303);
  assert.equal(context.exchanges(), 0);
  await context.agent.get("/api/account").expect(401);
});

test("denied consent and failed exchanges are safe and cannot be replayed", async (t) => {
  const context = fixture(t);
  const denied = await context.begin();
  const response = await context.agent
    .get("/api/auth/google/callback")
    .query({ state: denied.state, error: "access_denied" })
    .expect(303);
  assert.equal(
    new URL(response.headers.location).searchParams.get("auth_error"),
    "cancelled",
  );
  assert.equal(context.exchanges(), 0);
  const failed = await context.begin();
  const failure = await context.agent
    .get("/api/auth/google/callback")
    .query({ state: failed.state, code: "bad-code" })
    .expect(303);
  assert.equal(
    new URL(failure.headers.location).searchParams.get("auth_error"),
    "failed",
  );
  assert.ok(!failure.text.includes("provider-secret"));
  await context.agent
    .get("/api/auth/google/callback")
    .query({ state: failed.state, code: "valid-code" })
    .expect(303);
  assert.equal(context.exchanges(), 1);
  await context.agent.get("/api/account").expect(401);
});

test("logout requires the correct origin and CSRF token and invalidates the server session", async (t) => {
  const context = fixture(t);
  const { session, callback } = await context.login();
  const cookie = callback.headers["set-cookie"][0].split(";")[0];
  await context.agent
    .post("/api/auth/logout")
    .set("Origin", context.config.origin)
    .expect(403);
  await context.agent
    .post("/api/auth/logout")
    .set("Origin", "https://attacker.example")
    .set("X-CSRF-Token", session.csrfToken)
    .expect(403);
  await context.agent.get("/api/account").expect(200);
  const logout = await context.agent
    .post("/api/auth/logout")
    .set("Origin", context.config.origin)
    .set("X-CSRF-Token", session.csrfToken)
    .expect(204);
  assert.match(logout.headers["set-cookie"][0], /Expires=Thu, 01 Jan 1970/);
  await context.agent.get("/api/account").expect(401);
  await request(context.app)
    .get("/api/account")
    .set("Cookie", cookie)
    .expect(401);
});

test("production authorization cookies use Secure, HttpOnly and the __Host prefix", async (t) => {
  const context = fixture(t, { production: true, trustProxy: 1 });
  await context.agent.get("/api/auth/session").expect(400);
  const response = await context.agent
    .get("/api/auth/google")
    .set("X-Forwarded-Proto", "https")
    .expect(302);
  assert.match(response.headers["set-cookie"][0], /^__Host-3dprice\.sid=/);
  assert.match(response.headers["set-cookie"][0], /; Secure/);
  assert.match(response.headers["set-cookie"][0], /; HttpOnly/);
  assert.match(response.headers["set-cookie"][0], /; Path=\//);
  assert.ok(!response.headers["set-cookie"][0].includes("Domain="));
});

test("missing Google configuration keeps public calculations available and does not simulate login", async (t) => {
  const context = fixture(t, { googleEnabled: false });
  const response = await context.agent.get("/api/auth/session").expect(200);
  assert.equal(response.body.googleEnabled, false);
  const login = await context.agent.get("/api/auth/google").expect(303);
  assert.equal(
    new URL(login.headers.location).searchParams.get("auth_error"),
    "unavailable",
  );
  await context.agent.get("/api/account").expect(401);
});

test("login attempts are rate limited", async (t) => {
  const context = fixture(t, { googleEnabled: false });
  for (let index = 0; index < 30; index++)
    await context.agent.get("/api/auth/google").expect(303);
  await context.agent.get("/api/auth/google").expect(429);
});

test("SQLite persists accounts and sessions across restarts and rejects expired sessions", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "3d-price-auth-"));
  const file = join(directory, "auth.sqlite");
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  let storage = createStorage(file);
  const user = storage.upsertUser(profile);
  const valid = {
    userId: user.id,
    cookie: { expires: new Date(Date.now() + 60000) },
  };
  const write = (id, value) =>
    new Promise((resolve, reject) =>
      storage.sessionStore.set(id, value, (error) =>
        error ? reject(error) : resolve(),
      ),
    );
  const read = (id) =>
    new Promise((resolve, reject) =>
      storage.sessionStore.get(id, (error, data) =>
        error ? reject(error) : resolve(data),
      ),
    );
  await write("valid-session", valid);
  await write("expired-session", {
    ...valid,
    cookie: { expires: new Date(0) },
  });
  assert.equal(await read("expired-session"), null);
  storage.close();
  storage = createStorage(file);
  t.after(() => storage.close());
  assert.equal(storage.getUser(user.id).email, profile.email);
  assert.equal((await read("valid-session")).userId, user.id);
  const updated = storage.upsertUser({
    ...profile,
    email: "updated@example.com",
  });
  assert.equal(updated.id, user.id);
  assert.equal(updated.plan, "free");
  assert.notEqual(
    storage.upsertUser({ ...profile, sub: "different-google-account" }).id,
    user.id,
  );
});

test("configuration fails closed for production and rejects unsafe frontend URLs", () => {
  assert.equal(loadConfig({}).googleEnabled, false);
  assert.throws(() => loadConfig({ NODE_ENV: "production" }), /APP_URL/);
  for (const url of [
    "http://example.com/",
    "https://user:password@example.com/",
    "https://example.com/?redirect=evil",
    "https://example.com/api/",
  ]) {
    assert.throws(() => loadConfig({ ...settings, APP_URL: url }), /APP_URL/);
  }
  assert.throws(
    () => loadConfig({ ...settings, GOOGLE_CLIENT_SECRET: "" }),
    /GOOGLE_CLIENT/,
  );
  assert.throws(
    () => loadConfig({ ...settings, SESSION_SECRET: "short" }),
    /SESSION_SECRET/,
  );
  assert.throws(
    () =>
      loadConfig({
        ...settings,
        NODE_ENV: "production",
        APP_URL: "https://example.com/",
        SESSION_SECRET: "",
      }),
    /SESSION_SECRET/,
  );
  assert.equal(
    loadConfig({
      ...settings,
      NODE_ENV: "production",
      APP_URL: "https://example.com/",
      DATABASE_URL:
        "postgresql://test:password@db.example.com/app?sslmode=require",
    }).callbackUrl,
    "https://example.com/api/auth/google/callback",
  );
});

test("Node serves the built frontend and API at the same origin without exposing source files", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "3d-price-dist-"));
  writeFileSync(
    join(directory, "index.html"),
    '<!doctype html><div id="root"></div>',
  );
  writeFileSync(join(directory, "app.js"), 'console.log("frontend");');
  const config = loadConfig(settings);
  const storage = createStorage(":memory:");
  t.after(() => {
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  });
  const app = createApp({
    config,
    storage,
    google: {},
    distDirectory: directory,
  });
  const frontend = await request(app).get(config.basePath).expect(200);
  assert.match(frontend.text, /id="root"/);
  assert.equal(frontend.headers["set-cookie"], undefined);
  assert.match(
    frontend.headers["content-security-policy"],
    /script-src-attr 'none'/,
  );
  await request(app).get(`${config.basePath}app.js`).expect(200);
  await request(app).get("/.env").expect(404);
  await request(app).get("/server/config.js").expect(404);
  await request(app).get("/src/app/App.jsx").expect(404);
  await request(app).get("/shared/workspace.js").expect(404);
  await request(app)
    .get("/api/unknown")
    .expect(404)
    .expect("Content-Type", /json/);
});

test("database errors fail closed without leaking provider data or creating a session", async (t) => {
  const context = fixture(t);
  context.storage.upsertUser = () => {
    throw new Error("private-database-details");
  };
  const { state } = await context.begin();
  const response = await context.agent
    .get("/api/auth/google/callback")
    .query({ state, code: "valid-code" })
    .expect(500);
  assert.deepEqual(response.body, { error: "INTERNAL_ERROR" });
  await context.agent.get("/api/account").expect(401);
});

const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
});
const key = publicKey.export({ type: "spki", format: "pem" });
function signedToken(overrides = {}, signingKey = privateKey) {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    ...profile,
    email_verified: true,
    aud: settings.GOOGLE_CLIENT_ID,
    iss: "https://accounts.google.com",
    iat: now - 1,
    exp: now + 3600,
    nonce: "nonce-test",
    ...overrides,
  };
  const input = [
    Buffer.from(JSON.stringify({ alg: "RS256", kid: "test-key" })).toString(
      "base64url",
    ),
    Buffer.from(JSON.stringify(claims)).toString("base64url"),
  ].join(".");
  return `${input}.${sign("RSA-SHA256", Buffer.from(input), signingKey).toString("base64url")}`;
}
function provider(token) {
  const config = loadConfig(settings);
  const client = new OAuth2Client({
    clientId: config.clientId,
    clientSecret: config.clientSecret,
    redirectUri: config.callbackUrl,
  });
  // Only HTTP exchanges/certificate fetching are stubbed; JWT verification is real.
  client.getToken = async (options) => {
    assert.equal(options.codeVerifier, "pkce-test");
    return { tokens: { id_token: token } };
  };
  client.getFederatedSignonCertsAsync = async () => ({
    certs: { "test-key": key },
    format: "PEM",
  });
  return createGoogleAuth(config, client);
}

test("Google authorization requests include PKCE, state, nonce and only identity scopes", async () => {
  const result = await provider(signedToken()).authorization(
    "state-test",
    "nonce-test",
  );
  const url = new URL(result.url);
  assert.equal(url.origin, "https://accounts.google.com");
  assert.equal(url.searchParams.get("state"), "state-test");
  assert.equal(url.searchParams.get("nonce"), "nonce-test");
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.equal(
    url.searchParams.get("redirect_uri"),
    "http://localhost:5173/api/auth/google/callback",
  );
  assert.deepEqual(url.searchParams.get("scope").split(" "), [
    "openid",
    "email",
    "profile",
  ]);
  assert.ok(result.codeVerifier.length >= 43);
  assert.ok(!url.href.includes(result.codeVerifier));
});

test("Google adapter accepts a correctly signed identity without retaining provider tokens", async () => {
  assert.deepEqual(
    await provider(signedToken()).authenticate(
      "code",
      "pkce-test",
      "nonce-test",
    ),
    profile,
  );
});

test("Google adapter rejects forged, expired, wrong-audience/issuer/nonce and unverified identities", async () => {
  const wrongKey = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  }).privateKey;
  const tokens = [
    signedToken({}, wrongKey),
    signedToken({ exp: 1, iat: 0 }),
    signedToken({ aud: "someone-else" }),
    signedToken({ iss: "https://attacker.example" }),
    signedToken({ nonce: "other-nonce" }),
    signedToken({ email_verified: false }),
    signedToken({ sub: "" }),
    undefined,
  ];
  for (const token of tokens)
    await assert.rejects(() =>
      provider(token).authenticate("code", "pkce-test", "nonce-test"),
    );
});
