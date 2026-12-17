import { rateLimit } from "express-rate-limit";
import { randomToken, sameToken } from "./session.js";

const save = (request) =>
  new Promise((resolve, reject) =>
    request.session.save((error) => (error ? reject(error) : resolve())),
  );
const regenerate = (request) =>
  new Promise((resolve, reject) =>
    request.session.regenerate((error) => (error ? reject(error) : resolve())),
  );

export function registerAuthRoutes(app, { config, storage, google, security }) {
  const { currentUser, validCsrf, cookieName, cookieOptions } = security;
  const loginError = (response, code) => {
    const url = new URL(config.appUrl);
    url.searchParams.set("auth_error", code);
    return response.redirect(303, url.href);
  };
  app.get("/api/auth/session", async (request, response) => {
    const user = await currentUser(request);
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
      const user = await storage.upsertUser(profile);
      await regenerate(request);
      request.session.userId = user.id;
      request.session.csrfToken = randomToken();
      request.session.cookie.maxAge = config.sessionMaxAge;
      await save(request);
      response.redirect(303, config.appUrl);
    },
  );
  // Future paid endpoints must check a server-side entitlement after this identity check.
  app.get("/api/account", async (request, response) => {
    const user = await currentUser(request);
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
}
