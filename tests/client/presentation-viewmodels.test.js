import assert from "node:assert/strict";
import test from "node:test";
import createAccountViewModel from "../../src/viewmodels/createAccountViewModel.js";
import createWorkspaceNoticeViewModel from "../../src/viewmodels/createWorkspaceNoticeViewModel.js";

test("account commands flush pending changes and respect cancellation before signing out", async () => {
  const calls = [];
  let saved = false,
    confirmed = false;
  const auth = {
    user: { name: "Sara", email: "maker@example.com" },
    status: "ready",
    signOut: async () => calls.push("signOut"),
  };
  const workspace = {
    dirty: true,
    status: "error",
    flush: async () => {
      calls.push("flush");
      return saved;
    },
  };
  const viewModel = createAccountViewModel({
    auth,
    workspace,
    confirm: () => {
      calls.push("confirm");
      return confirmed;
    },
  });
  assert.equal(viewModel.avatar, "S");
  assert.equal(viewModel.signOutLabel, "Sair");
  await viewModel.signOut();
  assert.deepEqual(calls, ["flush", "confirm"]);
  confirmed = true;
  calls.length = 0;
  await viewModel.signOut();
  assert.deepEqual(calls, ["flush", "confirm", "signOut"]);
  saved = true;
  calls.length = 0;
  await viewModel.signOut();
  assert.deepEqual(calls, ["flush", "signOut"]);
});

test("workspace notices offer recovery commands appropriate to conflicts, network failures and guests", () => {
  const auth = {
    status: "ready",
    googleEnabled: true,
    loginUrl: "/api/auth/google",
  };
  const workspace = {
    ownerId: "alice",
    loaded: true,
    status: "error",
    error: { code: "WORKSPACE_CONFLICT" },
    reload() {},
    retry() {},
  };
  const conflict = createWorkspaceNoticeViewModel({
    workspace,
    auth,
    exportBackup() {},
  });
  assert.equal(conflict.role, "alert");
  assert.match(conflict.message, /outra aba/);
  assert.deepEqual(
    conflict.actions.map((action) => action.label),
    ["Exportar backup", "Recarregar conta", "Entrar novamente"],
  );
  assert.equal(conflict.actions[1].onClick, workspace.reload);
  const offline = createWorkspaceNoticeViewModel({
    workspace: { ...workspace, error: new Error("offline") },
    auth,
  });
  assert.equal(
    offline.actions.find((action) => action.label === "Tentar novamente")
      .onClick,
    workspace.retry,
  );
  const guest = createWorkspaceNoticeViewModel({
    workspace: { ownerId: null },
    auth,
  });
  assert.match(guest.message, /descartados ao recarregar/);
  assert.deepEqual(guest.actions, [
    { label: "Entrar para guardar meus dados", href: auth.loginUrl },
  ]);
});
