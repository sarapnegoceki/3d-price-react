import assert from "node:assert/strict";
import { before, test } from "node:test";
import { createElement, Fragment, useState } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { createServer } from "vite";
import { defaults } from "../../shared/workspace.js";
import useStudioViewModel from "../../src/viewmodels/useStudioViewModel.js";
import {
  PRINTER_CATALOG,
  createCatalogPrinter,
  printerCatalogId,
} from "../../src/models/printerCatalog.js";

let App, Calculator, Settings, History;
before(async () => {
  const server = await createServer({
    configFile: false,
    appType: "custom",
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    [App, Calculator, Settings, History] = await Promise.all(
      [
        "app/App",
        "views/CalculatorView",
        "views/SettingsView",
        "views/HistoryView",
      ].map(
        async (name) =>
          (await server.ssrLoadModule(`/src/${name}.jsx`)).default,
      ),
    );
  } finally {
    await server.close();
  }
});

function Controls({ signedIn, modelId }) {
  const [settings, setSettings] = useState(() =>
    modelId
      ? { ...defaults(), printers: [createCatalogPrinter(modelId)] }
      : defaults(),
  );
  const studio = useStudioViewModel({
    ownerId: signedIn ? "test-account" : null,
    loaded: true,
    settings,
    setSettings,
  });
  return createElement(
    Fragment,
    null,
    ...[
      [Calculator, studio.calculator],
      [Settings, studio.settings],
      [History, studio.history],
    ].map(([Component, viewModel], index) =>
      createElement(Component, { key: index, viewModel }),
    ),
  );
}

function render(t, element) {
  const dom = new JSDOM(renderToStaticMarkup(element));
  t.after(() => dom.window.close());
  return dom.window.document;
}

test("the public app renders the calculator before authentication finishes", (t) => {
  const document = render(t, createElement(App));
  assert.ok(document.getElementById("calculator"));
  assert.ok(document.getElementById("filamentPrice"));
  assert.ok(document.getElementById("printerWatts"));
  assert.ok(document.getElementById("pdfQuote"));
  assert.ok(document.getElementById("copyQuote"));
  assert.equal(document.getElementById("saveQuote"), null);
  assert.doesNotMatch(
    document.querySelector("nav").textContent,
    /Orçamentos salvos/,
  );
});

test("guest controls keep calculation and PDF customization but expose no storage actions", (t) => {
  const document = render(t, createElement(Controls, { signedIn: false }));
  for (const id of [
    "filamentName",
    "filamentPrice",
    "printerName",
    "printerWatts",
    "addQuoteItem",
    "pdfQuote",
    "copyQuote",
    "markup",
    "electricity",
    "wear",
    "laborRate",
    "mlRate",
    "shopeeExtra",
    "companyName",
    "companyLogo",
  ])
    assert.ok(document.getElementById(id), `${id} must remain public`);
  for (const id of [
    "saveQuote",
    "history",
    "exportCsv",
    "addFilament",
    "newFilName",
    "addPrinter",
    "newPrinterName",
    "exportBackup",
    "importBackup",
  ])
    assert.equal(document.getElementById(id), null, `${id} requires login`);
  assert.match(document.body.textContent, /descartados ao recarregar/);
  assert.doesNotMatch(document.body.textContent, /SALVA AUTOMATICAMENTE/);
});

test("a signed-in account gets quote history, preset management and backups", (t) => {
  const document = render(t, createElement(Controls, { signedIn: true }));
  for (const id of [
    "saveQuote",
    "history",
    "exportCsv",
    "addFilament",
    "newFilName",
    "addPrinter",
    "newPrinterName",
    "exportBackup",
    "importBackup",
    "filament",
    "printer",
    "pdfQuote",
    "copyQuote",
  ])
    assert.ok(
      document.getElementById(id),
      `${id} must be available after login`,
    );
  assert.match(document.body.textContent, /SALVA AUTOMATICAMENTE/);
});

test("all public catalog models can be selected without login or replacing personal presets", (t) => {
  for (const signedIn of [false, true]) {
    const document = render(t, createElement(Controls, { signedIn }));
    const select = document.getElementById("printer");
    const values = [...select.options].map((option) => option.value);
    for (const printer of PRINTER_CATALOG)
      assert.ok(values.includes(printerCatalogId(printer.id)));
    assert.ok(values.includes("a1mini"));
    assert.equal(new Set(values).size, values.length);
  }
});

test("official printer references distinguish PLA averages, nominal power and voltage choices", (t) => {
  const bambu = render(
    t,
    createElement(Controls, { signedIn: false, modelId: "bambu-a1-mini" }),
  );
  assert.equal(bambu.getElementById("printerWatts").value, "80");
  assert.match(
    bambu.getElementById("printerPowerHelp").textContent,
    /ensaio com PLA/,
  );
  assert.match(
    bambu.querySelector(".printer-specs").textContent,
    /Potência máxima/,
  );
  const source = bambu.querySelector(".printer-source-links a");
  assert.equal(new URL(source.href).hostname, "store.bblcdn.com");
  assert.ok(source.rel.includes("noopener"));
  const kobra = render(
    t,
    createElement(Controls, { signedIn: false, modelId: "anycubic-kobra-x" }),
  );
  assert.equal(kobra.getElementById("printerWatts").value, "475");
  assert.match(
    kobra.getElementById("printerPowerHelp").textContent,
    /não consumo médio/,
  );
  assert.equal(kobra.getElementById("printerPowerVariant").options.length, 2);
  assert.match(kobra.querySelector(".printer-specs").textContent, /1450 W/);
});
