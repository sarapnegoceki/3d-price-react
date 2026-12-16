export class WorkspaceError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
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
