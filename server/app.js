import { randomBytes, timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import express from "express";
import session from "express-session";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { registerWorkspaceRoutes } from "./workspace.js";

const randomToken = () => randomBytes(32).toString("base64url");
function sameToken(left, right) {
  if (typeof left !== "string" || typeof right !== "string") return false;
  const a = Buffer.from(left),
    b = Buffer.from(right);
  return a.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}
const save = (request) =>
  new Promise((resolve, reject) =>
    request.session.save((error) => (error ? reject(error) : resolve())),
  );
const regenerate = (request) =>
  new Promise((resolve, reject) =>
    request.session.regenerate((error) => (error ? reject(error) : resolve())),
  );

export function createApp({
  config,
  storage,
  google,
  distDirectory = resolve("dist"),
  logger = console,
}) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);
  app.use(
    helmet({
      strictTransportSecurity: config.production ? undefined : false,
      contentSecurityPolicy: {
        directives: { upgradeInsecureRequests: config.production ? [] : null },
      },
    }),
  );
  app.get("/api/health", (_request, response) =>
    response.json({ status: "ok" }),
  );
  app.use("/api", (_request, response, next) => {
    response.set("Cache-Control", "no-store");
    response.set("Referrer-Policy", "no-referrer");
    next();
  });
  app.use((request, response, next) => {
    if (config.production && !request.secure)
      return response.status(400).json({ error: "HTTPS_REQUIRED" });
    next();
  });
  const cookieName = config.production ? "__Host-3dprice.sid" : "3dprice.sid";
  const cookieOptions = {
    httpOnly: true,
    secure: config.production,
    sameSite: "lax",
    path: "/",
  };
  // Sessions belong only to the API; static files never create or extend them.
  app.use(
    "/api",
    session({
      name: cookieName,
      secret: config.secret,
      store: storage.sessionStore,
      resave: false,
      saveUninitialized: false,
      cookie: { ...cookieOptions, maxAge: config.sessionMaxAge },
    }),
  );
  const currentUser = (request) =>
    request.session?.userId ? storage.getUser(request.session.userId) : null;
  const validCsrf = (request) =>
    request.get("origin") === config.origin &&
    sameToken(request.get("x-csrf-token"), request.session.csrfToken);
  const loginError = (response, code) => {
    const url = new URL(config.appUrl);
    url.searchParams.set("auth_error", code);
    return response.redirect(303, url.href);
  };
  app.get("/api/auth/session", (request, response) => {
    const user = currentUser(request);
    response.json({
      user,
      csrfToken: user ? request.session.csrfToken : null,
      googleEnabled: config.googleEnabled,
      // Start on the configured origin even when a dev tab uses 127.0.0.1.
      loginUrl: new URL("/api/auth/google", config.appUrl).href,
    });
  });
  const loginLimit = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { error: "TOO_MANY_LOGIN_ATTEMPTS" },
  });
  app.get("/api/auth/google", loginLimit, async (request, response) => {
    if (!config.googleEnabled) return loginError(response, "unavailable");
    const state = randomToken(),
      nonce = randomToken();
    const { url, codeVerifier } = await google.authorization(state, nonce);
    request.session.oauth = {
      state,
      nonce,
      codeVerifier,
      expiresAt: Date.now() + config.oauthMaxAge,
    };
    // Anonymous authorization attempts expire sooner than signed-in sessions.
    if (!request.session.userId)
      request.session.cookie.maxAge = config.oauthMaxAge;
    await save(request);
    response.redirect(302, url);
  });
  app.get(
    "/api/auth/google/callback",
    loginLimit,
    async (request, response) => {
      const challenge = request.session.oauth;
      if (
        !challenge ||
        challenge.expiresAt <= Date.now() ||
        !sameToken(request.query.state, challenge.state)
      ) {
        return loginError(response, "expired");
      }
      // Consume the challenge before exchanging a code, including when Google denies consent.
      delete request.session.oauth;
      await save(request);
      if (request.query.error) return loginError(response, "cancelled");
      if (
        typeof request.query.code !== "string" ||
        request.query.code.length > 4096
      )
        return loginError(response, "failed");
      let profile;
      try {
        profile = await google.authenticate(
          request.query.code,
          challenge.codeVerifier,
          challenge.nonce,
        );
      } catch {
        return loginError(response, "failed");
      }
      const user = storage.upsertUser(profile);
      await regenerate(request);
      request.session.userId = user.id;
      request.session.csrfToken = randomToken();
      request.session.cookie.maxAge = config.sessionMaxAge;
      await save(request);
      response.redirect(303, config.appUrl);
    },
  );
  // Future paid endpoints must check a server-side entitlement after this identity check.
  app.get("/api/account", (request, response) => {
    const user = currentUser(request);
    if (!user)
      return response.status(401).json({ error: "AUTHENTICATION_REQUIRED" });
    response.json({ user });
  });
  app.post("/api/auth/logout", async (request, response) => {
    if (!validCsrf(request)) {
      return response.status(403).json({ error: "INVALID_CSRF_TOKEN" });
    }
    await new Promise((resolve, reject) =>
      request.session.destroy((error) => (error ? reject(error) : resolve())),
    );
    response.clearCookie(cookieName, cookieOptions);
    response.status(204).end();
  });
  registerWorkspaceRoutes(app, { config, storage, currentUser, validCsrf });
  app.use("/api", (_request, response) =>
    response.status(404).json({ error: "NOT_FOUND" }),
  );
  if (existsSync(resolve(distDirectory, "index.html"))) {
    if (config.basePath !== "/")
      app.get("/", (_request, response) =>
        response.redirect(302, config.basePath),
      );
    app.use(
      config.basePath,
      express.static(distDirectory, { index: false, dotfiles: "deny" }),
    );
    const basePattern = config.basePath.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    app.get(new RegExp(`^${basePattern}.*`), (request, response, next) => {
      if (!request.accepts("html")) return next();
      response
        .set("Cache-Control", "no-cache")
        .sendFile(resolve(distDirectory, "index.html"));
    });
  }
  app.use((error, _request, response, _next) => {
    if (error.type === "entity.too.large")
      return response.status(413).json({ error: "WORKSPACE_TOO_LARGE" });
    if (error.type === "entity.parse.failed")
      return response.status(400).json({ error: "INVALID_JSON" });
    // Do not log request URLs, provider errors, tokens or profile details.
    logger.error("Falha interna no servidor de autenticação.");
    if (!response.headersSent)
      response.status(500).json({ error: "INTERNAL_ERROR" });
  });
  return app;
}
