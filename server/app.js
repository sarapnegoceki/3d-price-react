import { existsSync } from "node:fs";
import { resolve } from "node:path";
import express from "express";
import helmet from "helmet";
import { createSessionSecurity } from "./auth/session.js";
import { registerAuthRoutes } from "./auth/routes.js";
import { registerWorkspaceRoutes } from "./workspace/routes.js";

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
  app.get("/api/health", async (_request, response) => {
    response.set("Cache-Control", "no-store");
    try {
      await storage.health?.();
      response.json({
        status: "ok",
        ...(config.commit ? { commit: config.commit } : {}),
      });
    } catch {
      response.status(503).json({ status: "unavailable" });
    }
  });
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
  const security = createSessionSecurity({ config, storage });
  app.use("/api", security.middleware);
  registerAuthRoutes(app, { config, storage, google, security });
  registerWorkspaceRoutes(app, {
    storage,
    currentUser: security.currentUser,
    validCsrf: security.validCsrf,
  });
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
