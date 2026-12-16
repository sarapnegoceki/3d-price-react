import assert from "node:assert/strict";
import test from "node:test";
import { act, createElement, StrictMode, useLayoutEffect } from "react";
import { JSDOM } from "jsdom";
import { defaults, STORAGE_KEY } from "./model.js";
import useWorkspace from "./useWorkspace.js";
import useStudio from "./useStudio.js";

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
  window.scrollTo = () => {};
  const rows = new Map([
    ["alice", { settings: content("Alice"), version: 1 }],
    ["bob", { settings: content("Bob"), version: 1 }],
  ]);
  const writes = [];
  const requests = [];
  const respond = (data, status = 200) =>
    new Response(JSON.stringify(data), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  globalThis.fetch = async (_url, options) => {
    requests.push({ url: _url, options });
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
  let latest, latestStudio;
  function Probe({ auth }) {
    const workspace = useWorkspace(auth);
    const studio = useStudio(workspace);
    useLayoutEffect(() => {
      latest = workspace;
      latestStudio = studio;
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
    requests,
    get current() {
      return latest;
    },
    get studio() {
      return latestStudio;
    },
    async render(auth, key = auth.user?.id || "guest") {
      await act(async () =>
        root.render(
          createElement(StrictMode, null, createElement(Probe, { key, auth })),
        ),
      );
    },
  };
}

test("account content is isolated from other accounts and the visitor's localStorage", async (t) => {
  const page = await browser(t);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(content("Visitor")));
  await page.render({ ...guest, status: "loading" });
  assert.equal(page.current.loaded, true);
  assert.deepEqual(page.current.settings, defaults());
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
  assert.deepEqual(page.current.settings, defaults());
  await page.render(account("alice"));
  assert.equal(page.current.settings.companyName, "Alice updated");
});

test("public calculations work while auth is pending or unavailable without storage or workspace requests", async (t) => {
  const page = await browser(t);
  let storageAccesses = 0;
  Object.defineProperty(window, "localStorage", {
    get() {
      storageAccesses++;
      throw new Error("Browser storage unavailable");
    },
  });
  await page.render({ ...guest, status: "loading" });
  assert.equal(page.current.loaded, true);
  assert.equal(page.studio.canSave, false);
  const originalCost = page.studio.result.cost;
  await act(async () => {
    page.studio
      .presetProps("filament", "price")
      .onChange({ target: { value: "180" } });
    page.studio
      .presetProps("printer", "watts")
      .onChange({ target: { value: "250" } });
    page.studio.settingProps("markup").onChange({ target: { value: "150" } });
  });
  assert.ok(page.studio.result.cost > originalCost);
  assert.equal(page.studio.result.fil.price, 180);
  assert.equal(page.studio.result.pr.watts, 250);
  assert.equal(page.studio.result.markup, 150);
  await page.render(guest);
  await page.render({ ...guest, status: "unavailable" });
  assert.equal(page.studio.result.fil.price, 180);
  assert.equal(page.current.status, "temporary");
  assert.equal(page.current.dirty, false);
  assert.equal(await page.current.flush(), false);
  const warning = new window.Event("beforeunload", { cancelable: true });
  window.dispatchEvent(warning);
  assert.equal(warning.defaultPrevented, false);
  assert.equal(page.requests.length, 0);
  assert.equal(storageAccesses, 0);
});

test("a fresh guest mount discards temporary edits without replacing legacy browser content", async (t) => {
  const page = await browser(t);
  const legacy = JSON.stringify(content("Preserved legacy data"));
  window.localStorage.setItem(STORAGE_KEY, legacy);
  await page.render(guest);
  await act(async () => {
    page.studio
      .presetProps("filament", "name")
      .onChange({ target: { value: "PETG temporário" } });
    page.studio
      .settingProps("companyName")
      .onChange({ target: { value: "Temporary studio" } });
    page.studio
      .fieldProps("pieceName")
      .onChange({ target: { value: "Temporary piece" } });
  });
  await act(async () => page.studio.addItem());
  assert.equal(page.studio.quoteItems.length, 1);
  assert.equal(page.studio.quoteItems[0].filament, "PETG temporário");
  assert.equal(page.current.settings.companyName, "Temporary studio");
  window.dispatchEvent(
    new window.StorageEvent("storage", {
      key: STORAGE_KEY,
      newValue: JSON.stringify(content("Other tab")),
    }),
  );
  assert.equal(page.current.settings.companyName, "Temporary studio");
  await page.render(guest, "fresh-guest");
  assert.deepEqual(page.current.settings, defaults());
  assert.equal(page.studio.quoteItems.length, 0);
  assert.equal(page.studio.draft.pieceName, "");
  assert.equal(window.localStorage.getItem(STORAGE_KEY), legacy);
  assert.equal(page.requests.length, 0);
});

test("guest actions cannot save quotes, open history or import and export stored content", async (t) => {
  const page = await browser(t);
  await page.render(guest);
  let fileRead = false;
  window.confirm = () => {
    throw new Error("Guest action reached a confirmation");
  };
  await act(async () => {
    page.studio.saveQuote();
    page.studio.openQuote({ id: "private", name: "Private quote" });
    page.studio.deleteQuote("private");
    page.studio.setPage("history");
    page.studio.exportBackup();
    page.studio.exportCsv();
    await page.studio.importBackup({
      text: async () => {
        fileRead = true;
        return "{}";
      },
    });
  });
  assert.equal(page.studio.page, "calculator");
  assert.deepEqual(page.current.settings, defaults());
  assert.equal(page.studio.canSave, false);
  assert.match(page.studio.toast, /Entre com Google/);
  assert.equal(fileRead, false);
  assert.equal(page.requests.length, 0);
});

test("a signed-in account can save a quote and settings, then logout returns to a temporary calculation", async (t) => {
  const page = await browser(t);
  await page.render(account("alice"));
  assert.equal(page.studio.canSave, true);
  await act(async () => {
    page.studio
      .fieldProps("pieceName")
      .onChange({ target: { value: "Peça da Alice" } });
    page.studio.settingProps("markup").onChange({ target: { value: "120" } });
  });
  await act(async () => page.studio.saveQuote());
  await act(async () => assert.equal(await page.current.flush(), true));
  await act(async () => page.studio.setPage("history"));
  assert.equal(page.studio.page, "history");
  const saved = page.rows.get("alice").settings;
  assert.equal(saved.quotes.length, 1);
  assert.equal(saved.quotes[0].name, "Peça da Alice");
  assert.equal(saved.markup, 120);
  await page.render(guest);
  assert.equal(page.studio.canSave, false);
  assert.equal(page.studio.page, "calculator");
  assert.deepEqual(page.current.settings, defaults());
  await page.render(account("alice"));
  assert.equal(page.current.settings.quotes[0].name, "Peça da Alice");
});

test("guests select catalog models and customize energy without storage requests or duplicate presets", async (t) => {
  const page = await browser(t);
  await page.render(guest);
  const choose = async (id) =>
    act(async () =>
      page.studio.fieldProps("printer").onChange({ target: { value: id } }),
    );
  await choose("catalog:bambu-a1-mini");
  assert.equal(page.studio.result.pr.name, "Bambu Lab A1 mini");
  assert.equal(page.studio.result.pr.watts, 80);
  await act(async () =>
    page.studio
      .presetProps("printer", "watts")
      .onChange({ target: { value: "70" } }),
  );
  assert.equal(page.studio.result.pr.powerBasis, "custom");
  await choose("catalog:creality-ender-3-v3-se");
  assert.equal(page.studio.result.pr.watts, 350);
  await choose("catalog:bambu-a1-mini");
  assert.equal(page.studio.result.pr.watts, 70);
  assert.equal(page.current.settings.printers.length, 3);
  await act(async () => page.studio.restorePrinterPower());
  assert.equal(page.studio.result.pr.watts, 80);
  assert.equal(page.studio.result.pr.powerBasis, "official-average");
  await act(async () => page.studio.addItem());
  assert.equal(page.studio.quoteItems[0].printer, "Bambu Lab A1 mini");
  assert.equal(page.studio.quoteItems[0].printerId, "catalog:bambu-a1-mini");
  assert.equal(page.requests.length, 0);
  await page.render(guest, "new-guest");
  assert.deepEqual(page.current.settings, defaults());
});

test("catalog voltage and personalized power persist only in the signed-in account", async (t) => {
  const page = await browser(t);
  await page.render(account("alice"));
  await act(async () =>
    page.studio
      .fieldProps("printer")
      .onChange({ target: { value: "catalog:anycubic-kobra-x" } }),
  );
  await act(async () => page.studio.setPrinterPowerVariant("220"));
  assert.equal(page.studio.result.pr.watts, 1450);
  assert.equal(page.studio.result.pr.powerVariant, "220");
  await act(async () =>
    page.studio
      .presetProps("printer", "watts")
      .onChange({ target: { value: "125" } }),
  );
  await act(async () => page.studio.saveQuote());
  await act(async () => assert.equal(await page.current.flush(), true));
  const saved = page.rows.get("alice").settings;
  assert.equal(saved.printers[1].watts, 125);
  assert.equal(saved.printers[1].powerBasis, "custom");
  assert.equal(saved.quotes[0].printer, "Anycubic Kobra X");
  await page.render(account("bob"));
  assert.equal(page.current.settings.printers.length, 1);
  await page.render(account("alice"));
  await act(async () =>
    page.studio
      .fieldProps("printer")
      .onChange({ target: { value: "catalog:anycubic-kobra-x" } }),
  );
  assert.equal(page.studio.result.pr.watts, 125);
  assert.equal(page.studio.result.pr.powerVariant, "220");
  assert.equal(page.current.settings.printers.length, 2);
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
