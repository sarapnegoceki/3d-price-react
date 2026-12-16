import assert from "node:assert/strict";
import test from "node:test";
import {
  createWorkspaceQueue,
  WorkspaceError,
} from "../../src/models/workspaceQueue.js";

test("rapid edits during a save are serialized with increasing versions and all changes retained", async () => {
  let release;
  const first = new Promise((resolve) => {
    release = resolve;
  });
  const calls = [];
  const queue = createWorkspaceQueue({
    settings: { value: 0 },
    version: 0,
    put: async (settings, version) => {
      calls.push({ settings, version });
      if (calls.length === 1) await first;
      return { version: version + 1 };
    },
  });
  queue.update({ value: 1 });
  const saving = queue.flush();
  queue.update({ value: 2 });
  const concurrent = queue.flush();
  release();
  await Promise.all([saving, concurrent]);
  assert.deepEqual(calls, [
    { settings: { value: 1 }, version: 0 },
    { settings: { value: 2 }, version: 1 },
  ]);
  assert.equal(queue.dirty, false);
});

test("a network error retains pending changes and retries the latest content", async () => {
  let online = false;
  const calls = [];
  const queue = createWorkspaceQueue({
    settings: { value: 0 },
    version: 3,
    put: async (settings, version) => {
      calls.push({ settings, version });
      if (!online) throw new Error("offline");
      return { version: version + 1 };
    },
  });
  queue.update({ value: 1 });
  await assert.rejects(() => queue.flush(), /offline/);
  assert.equal(queue.dirty, true);
  queue.update({ value: 2 });
  online = true;
  await queue.flush();
  assert.deepEqual(calls.at(-1), { settings: { value: 2 }, version: 3 });
  assert.equal(queue.dirty, false);
});

test("version or identity conflicts pause writes instead of forcing an overwrite", async () => {
  for (const code of ["WORKSPACE_CONFLICT", "ACCOUNT_CHANGED"]) {
    let calls = 0;
    const queue = createWorkspaceQueue({
      settings: {},
      version: 0,
      put: async () => {
        calls++;
        throw new WorkspaceError(code);
      },
    });
    queue.update({ private: "pending" });
    await assert.rejects(
      () => queue.flush(),
      (error) => error.code === code,
    );
    queue.update({ private: "new edit" });
    await assert.rejects(
      () => queue.flush(),
      (error) => error.code === code,
    );
    assert.equal(calls, 1);
    assert.equal(queue.dirty, true);
  }
});

test("changing accounts disposes the old queue and ignores late save callbacks", async () => {
  let finish;
  const result = new Promise((resolve) => {
    finish = resolve;
  });
  let commits = 0,
    calls = 0;
  const queue = createWorkspaceQueue({
    settings: {},
    version: 0,
    put: async () => {
      calls++;
      return result;
    },
    onCommit: () => {
      commits++;
    },
  });
  queue.update({ private: "A" });
  const saving = queue.flush();
  queue.update({ private: "A2" });
  queue.dispose();
  finish({ version: 1 });
  await saving;
  assert.equal(commits, 0);
  assert.equal(calls, 1);
});
