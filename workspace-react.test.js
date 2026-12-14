import assert from "node:assert/strict";
import test from "node:test";
import { act, createElement, StrictMode, useLayoutEffect } from "react";
import { JSDOM } from "jsdom";
import { defaults, STORAGE_KEY } from "./model.js";
import useWorkspace from "./useWorkspace.js";

const account = (id) => ({
  user: { id },
  status: "ready",
  csrfToken: `csrf-${id}`,
  retry: async () => {},
});
const guest = { user: null, status: "ready", retry: async () => {} };
const content = (name) => ({ ...defaults(), companyName: name });

async function browser(t, intercept) {
  const dom = new JSDOM('<div id="root"></div>', {
    url: "http://localhost:5173/3d-price-react/",
  });
  const names = ["window", "document", "IS_REACT_ACT_ENVIRONMENT", "fetch"];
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
  const rows = new Map([
    ["alice", { settings: content("Alice"), version: 1 }],
    ["bob", { settings: content("Bob"), version: 1 }],
  ]);
  const writes = [];
  const respond = (data, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  globalThis.fetch = async (_url, options) => {
    const ownerId = options.headers["X-Workspace-Owner"];
    const row = rows.get(ownerId) || { settings: defaults(), version: 0 };
    const override = intercept?.({ ownerId, options, respond });
    if (override) return override;
    if (options.method === "PUT") {
      const data = JSON.parse(options.body);
      if (options.headers["X-CSRF-Token"] !== `csrf-${ownerId}`)
        return respond({ error: "INVALID_CSRF_TOKEN" }, 403);
      if (data.version !== row.version)
        return respond({ error: "WORKSPACE_CONFLICT" }, 409);
      writes.push({ ownerId, ...data });
      rows.set(ownerId, { settings: data.settings, version: row.version + 1 });
      return respond({ ownerId, version: row.version + 1 });
    }
    return respond({ ownerId, ...row });
  };
  const { createRoot } = await import("react-dom/client");
  const root = createRoot(document.getElementById("root"));
  let latest;
  function Probe({ auth }) {
    const workspace = useWorkspace(auth);
    useLayoutEffect(() => {
      latest = workspace;
    });
    return createElement(
      "p",
      null,
      workspace.loaded ? workspace.settings.companyName : "Loading",
    );
  }
  t.after(async () => {
    await act(async () => root.unmount());
    dom.window.close();
    for (const name of names) {
      const descriptor = previous.get(name);
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  });
  return {
    rows,
    writes,
    get current() {
      return latest;
    },
    async render(auth) {
      await act(async () =>
        root.render(
          createElement(
            StrictMode,
            null,
            createElement(Probe, { key: auth.user?.id || "guest", auth }),
          ),
        ),
      );
    },
  };
}

test("account content is isolated from other accounts and the visitor's localStorage", async (t) => {
  const page = await browser(t);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(content("Visitor")));
  await page.render({ ...guest, status: "loading" });
  assert.equal(page.current.loaded, false);
  await page.render(account("alice"));
  assert.equal(page.current.settings.companyName, "Alice");
  assert.equal(page.writes.length, 0);
  await act(async () =>
    page.current.setSettings((previous) => ({
      ...previous,
      companyName: "Alice updated",
    })),
  );
  await act(async () => assert.equal(await page.current.flush(), true));
  assert.equal(page.rows.get("alice").settings.companyName, "Alice updated");
  assert.equal(
    JSON.parse(window.localStorage.getItem(STORAGE_KEY)).companyName,
    "Visitor",
  );
  await page.render(account("bob"));
  assert.equal(page.current.settings.companyName, "Bob");
  await page.render(guest);
  assert.equal(page.current.settings.companyName, "Visitor");
  await page.render(account("alice"));
  assert.equal(page.current.settings.companyName, "Alice updated");
});

test("late responses from the previous account cannot replace the current account's data", async (t) => {
  let finish;
  const pending = new Promise((resolve) => {
    finish = resolve;
  });
  const page = await browser(t, ({ ownerId, options }) =>
    ownerId === "alice" && !options.method ? pending : null,
  );
  await page.render(account("alice"));
  assert.equal(page.current.loaded, false);
  await page.render(account("bob"));
  assert.equal(page.current.settings.companyName, "Bob");
  await act(async () =>
    finish(
      new Response(
        JSON.stringify({
          ownerId: "alice",
          settings: content("private-Alice"),
          version: 1,
        }),
        { headers: { "Content-Type": "application/json" } },
      ),
    ),
  );
  assert.equal(page.current.ownerId, "bob");
  assert.equal(page.current.settings.companyName, "Bob");
});

test("failed saves keep edits visible, protect page unload and can be retried", async (t) => {
  let offline = true;
  const page = await browser(t, ({ options }) =>
    options.method === "PUT" && offline
      ? Promise.reject(new TypeError("offline"))
      : null,
  );
  await page.render(account("alice"));
  await act(async () => page.current.setSettings(content("Unsaved edits")));
  await act(async () => assert.equal(await page.current.flush(), false));
  assert.equal(page.current.settings.companyName, "Unsaved edits");
  assert.equal(page.current.dirty, true);
  assert.equal(page.current.status, "error");
  const warning = new window.Event("beforeunload", { cancelable: true });
  window.dispatchEvent(warning);
  assert.equal(warning.defaultPrevented, true);
  offline = false;
  await act(async () => assert.equal(await page.current.flush(), true));
  assert.equal(page.current.dirty, false);
  assert.equal(page.rows.get("alice").settings.companyName, "Unsaved edits");
});

test("conflicting edits are preserved until reload is explicitly confirmed", async (t) => {
  const page = await browser(t);
  await page.render(account("alice"));
  page.rows.set("alice", {
    settings: content("Changed in another tab"),
    version: 2,
  });
  await act(async () =>
    page.current.setSettings(content("My pending changes")),
  );
  await act(async () => assert.equal(await page.current.flush(), false));
  assert.equal(page.current.error.code, "WORKSPACE_CONFLICT");
  window.confirm = () => false;
  await act(async () => page.current.reload());
  assert.equal(page.current.settings.companyName, "My pending changes");
  window.confirm = () => true;
  await act(async () => page.current.reload());
  assert.equal(page.current.settings.companyName, "Changed in another tab");
  assert.equal(page.current.dirty, false);
});

test("visitor data is copied to an account only after an explicit import", async (t) => {
  const page = await browser(t);
  window.localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify(content("Old visitor content")),
  );
  await page.render(account("alice"));
  assert.equal(page.current.settings.companyName, "Alice");
  assert.equal(page.current.hasGuestData, true);
  window.confirm = () => false;
  await act(async () => page.current.importGuest());
  assert.equal(page.current.settings.companyName, "Alice");
  window.confirm = () => true;
  await act(async () => page.current.importGuest());
  await act(async () => assert.equal(await page.current.flush(), true));
  assert.equal(
    page.rows.get("alice").settings.companyName,
    "Old visitor content",
  );
  assert.equal(
    JSON.parse(window.localStorage.getItem(STORAGE_KEY)).companyName,
    "Old visitor content",
  );
});
