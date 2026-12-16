import express from "express";
import { defaults, validateBackup } from "../../shared/workspace.js";

const keys = Object.keys(defaults());

export function registerWorkspaceRoutes(
  app,
  { storage, currentUser, validCsrf },
) {
  async function authenticated(request, response, next) {
    const user = await currentUser(request);
    if (!user)
      return response.status(401).json({ error: "AUTHENTICATION_REQUIRED" });
    // An old tab must not write account A's content after another tab signs into B.
    if (request.get("x-workspace-owner") !== user.id) {
      return response.status(409).json({ error: "ACCOUNT_CHANGED" });
    }
    request.workspaceUser = user;
    next();
  }
  app.get("/api/workspace", authenticated, async (request, response) => {
    const saved = await storage.getWorkspace(request.workspaceUser.id);
    response.json({
      ownerId: request.workspaceUser.id,
      ...(saved || { settings: defaults(), version: 0, updatedAt: null }),
    });
  });
  app.put(
    "/api/workspace",
    authenticated,
    (request, response, next) => {
      if (!validCsrf(request))
        return response.status(403).json({ error: "INVALID_CSRF_TOKEN" });
      next();
    },
    express.json({ limit: "5mb" }),
    async (request, response) => {
      const { version, settings } = request.body || {};
      if (
        !Number.isSafeInteger(version) ||
        version < 0 ||
        version >= Number.MAX_SAFE_INTEGER ||
        Object.keys(request.body || {}).some(
          (key) => !["version", "settings"].includes(key),
        )
      ) {
        return response.status(400).json({ error: "INVALID_WORKSPACE" });
      }
      let data;
      try {
        const valid = validateBackup(settings);
        if (typeof valid.companyLogo !== "string")
          throw new Error("Invalid logo");
        data = Object.fromEntries(keys.map((key) => [key, valid[key]]));
      } catch {
        return response.status(400).json({ error: "INVALID_WORKSPACE" });
      }
      const saved = await storage.saveWorkspace(
        request.workspaceUser.id,
        data,
        version,
      );
      if (!saved)
        return response.status(409).json({ error: "WORKSPACE_CONFLICT" });
      response.json({ ownerId: request.workspaceUser.id, ...saved });
    },
  );
}
