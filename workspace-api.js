import { validateBackup } from "./model.js";

export class WorkspaceError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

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

// Serialize writes so rapid edits cannot reuse the same version or drop a newer edit.
export function createWorkspaceQueue({
  settings,
  version,
  put,
  onStatus = () => {},
  onCommit = () => {},
}) {
  let saved = JSON.stringify(settings),
    latest = saved;
  let active = null,
    failure = null,
    disposed = false;
  const emit = (status) => {
    if (!disposed) onStatus(status, failure);
  };
  return {
    update(settings) {
      latest = JSON.stringify(settings);
      if (!active && !failure) emit(latest === saved ? "saved" : "pending");
    },
    async flush() {
      if (active) return active;
      if (["WORKSPACE_CONFLICT", "ACCOUNT_CHANGED"].includes(failure?.code))
        throw failure;
      failure = null;
      active = (async () => {
        while (!disposed && latest !== saved) {
          const snapshot = latest;
          emit("saving");
          try {
            const result = await put(JSON.parse(snapshot), version);
            if (result.version !== version + 1)
              throw new WorkspaceError("INVALID_RESPONSE");
            version = result.version;
            saved = snapshot;
            if (!disposed) onCommit(result);
          } catch (error) {
            failure = error;
            emit("error");
            throw error;
          }
        }
        emit("saved");
      })();
      try {
        await active;
      } finally {
        active = null;
      }
    },
    get dirty() {
      return latest !== saved;
    },
    dispose() {
      disposed = true;
    },
  };
}
