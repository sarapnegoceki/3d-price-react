import {
  defaults,
  readSettings,
  validateBackup,
} from "../../shared/workspace.js";

import { WorkspaceError } from "../models/workspaceQueue.js";

export async function workspaceRequest({
  ownerId,
  csrfToken,
  signal,
  ...options
}) {
  const response = await fetch("/api/workspace", {
    ...options,
    credentials: "same-origin",
    cache: "no-store",
    signal,
    headers: {
      "X-Workspace-Owner": ownerId,
      ...(options.method === "PUT"
        ? { "Content-Type": "application/json", "X-CSRF-Token": csrfToken }
        : {}),
    },
  });
  const data = await response.json();
  if (!response.ok)
    throw new WorkspaceError(data.error || "WORKSPACE_UNAVAILABLE");
  if (data.ownerId !== ownerId) throw new WorkspaceError("ACCOUNT_CHANGED");
  if (!Number.isSafeInteger(data.version) || data.version < 0)
    throw new WorkspaceError("INVALID_RESPONSE");
  if (options.method !== "PUT") data.settings = validateBackup(data.settings);
  return data;
}

export const workspaceRepository = {
  load: ({ ownerId, signal }) => workspaceRequest({ ownerId, signal }),
  save: ({ ownerId, csrfToken, settings, version }) =>
    workspaceRequest({
      ownerId,
      csrfToken,
      method: "PUT",
      body: JSON.stringify({ settings, version }),
    }),
  readLegacySettings() {
    try {
      return readSettings(window.localStorage);
    } catch {
      return defaults();
    }
  },
};
