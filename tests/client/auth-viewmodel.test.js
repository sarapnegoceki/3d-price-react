import assert from "node:assert/strict";
import test from "node:test";
import { act, createElement, StrictMode, useLayoutEffect } from "react";
import { JSDOM } from "jsdom";
import useAuthViewModel from "../../src/viewmodels/useAuthViewModel.js";

test("auth ViewModel uses its service and refreshes a changed session before allowing logout", async (t) => {
  const dom = new JSDOM('<div id="root"></div>', { url: "http://localhost/" });
  const names = ["window", "document", "IS_REACT_ACT_ENVIRONMENT"];
  const previous = new Map(
    names.map((name) => [
      name,
      Object.getOwnPropertyDescriptor(globalThis, name),
    ]),
  );
  Object.assign(globalThis, {
    window: dom.window,
    document: dom.window.document,
    IS_REACT_ACT_ENVIRONMENT: true,
  });
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(document.getElementById("root"));
  t.after(async () => {
    await act(async () => root.unmount());
    dom.window.close();
    for (const name of names) {
      const descriptor = previous.get(name);
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  });
  let sessionChanged = true;
  const tokens = [];
  const service = {
    async readSession() {
      return {
        user: { id: "alice" },
        csrfToken: "csrf-alice",
        googleEnabled: true,
        loginUrl: "/api/auth/google",
      };
    },
    async signOut(token) {
      tokens.push(token);
      return { sessionChanged };
    },
  };
  let viewModel;
  function Probe() {
    const current = useAuthViewModel({ service });
    useLayoutEffect(() => {
      viewModel = current;
    });
    return null;
  }
  await act(async () =>
    root.render(createElement(StrictMode, null, createElement(Probe))),
  );
  assert.equal(viewModel.status, "ready");
  assert.equal(viewModel.user.id, "alice");
  await act(async () => viewModel.signOut());
  assert.equal(viewModel.user.id, "alice");
  assert.match(viewModel.error, /sessão mudou/);
  assert.equal(viewModel.signingOut, false);
  sessionChanged = false;
  await act(async () => viewModel.signOut());
  assert.equal(viewModel.user, null);
  assert.equal(viewModel.error, "");
  assert.equal(viewModel.loginUrl, "/api/auth/google");
  assert.deepEqual(tokens, ["csrf-alice", "csrf-alice"]);
});
