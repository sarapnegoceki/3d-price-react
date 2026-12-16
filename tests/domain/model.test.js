import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  calculate,
  initialDraft,
  parseDuration,
  validDuration,
} from "../../shared/calculator.js";
import { csvFor, discounted } from "../../shared/quotes.js";
import {
  defaults,
  readSettings,
  validateBackup,
  STORAGE_KEY,
  OLD_STORAGE_KEY,
} from "../../shared/workspace.js";
import { renderPrintQuote } from "../../src/services/quoteDocument.js";

const fixtures = JSON.parse(
  readFileSync(
    new URL("../fixtures/legacy-fixtures.json", import.meta.url),
    "utf8",
  ),
);
for (const fixture of fixtures) {
  test(`v5.1 parity: ${fixture.name}`, () => {
    const settings = { ...defaults(), ...fixture.settings };
    const result = calculate(fixture.draft, settings, {
      filament: "pla",
      printer: "a1mini",
    });
    for (const [key, expected] of Object.entries(fixture.expected)) {
      assert.ok(
        Math.abs(result[key] - expected) < 1e-9,
        `${key}: ${result[key]} != ${expected}`,
      );
    }
  });
}
test("duration preserves minutes as fractions of hours and rejects invalid input", () => {
  assert.equal(parseDuration("02:30"), 2.5);
  assert.equal(parseDuration("01:05"), 1 + 5 / 60);
  assert.equal(validDuration("02:60"), false);
  assert.equal(validDuration("2.5"), false);
  assert.equal(parseDuration("02:60"), 0);
});
test("discount applies to the full multi-item quote and never makes the total negative", () => {
  const items = [
    { sale: 20, cost: 10, profit: 10, fees: 0, qty: 2 },
    { sale: 15, cost: 5, profit: 10, fees: 0, qty: 1 },
  ];
  assert.deepEqual(discounted(items, 5), {
    sale: 35,
    cost: 15,
    profit: 20,
    fees: 0,
    qty: 3,
    discount: 5,
    finalSale: 30,
  });
  assert.equal(discounted(items, 100).finalSale, 0);
  assert.equal(discounted(items, 100).discount, 35);
});
test("an impossible fee configuration does not produce a usable sale price", () => {
  const result = calculate(
    { ...initialDraft(), channel: "shopee" },
    { ...defaults(), shopeeExtra: 95 },
    { filament: "pla", printer: "a1mini" },
  );
  assert.equal(Number.isFinite(result.sale), false);
});
test("v5.1 backup with saved multi-item quote and individual printer wear round-trips", () => {
  const settings = defaults();
  settings.printers[0].wear = 1.3;
  settings.quotes = [
    {
      id: "q123",
      name: "Orçamento de teste",
      date: "01/01/2026",
      qty: 2,
      cost: 8,
      sale: 16,
      profit: 8,
      fees: 0,
      items: [
        {
          name: "Peça",
          qty: 2,
          unit: 8,
          sale: 16,
          cost: 8,
          profit: 8,
          fees: 0,
          inputs: { hours: "02:30", grams: "30" },
        },
      ],
    },
  ];
  assert.deepEqual(
    validateBackup(JSON.parse(JSON.stringify(settings))),
    settings,
  );
  const storage = {
    getItem: (key) => (key === STORAGE_KEY ? JSON.stringify(settings) : null),
  };
  assert.deepEqual(readSettings(storage), settings);
});
test("reads the older storage key and fills newer defaults without dropping quotes", () => {
  const old = {
    filaments: defaults().filaments,
    printers: defaults().printers,
    quotes: [],
  };
  const result = readSettings({
    getItem: (key) => (key === OLD_STORAGE_KEY ? JSON.stringify(old) : null),
  });
  assert.equal(result.quoteValidity, 7);
  assert.deepEqual(result.quotes, []);
});
test("malformed imports and non-image logos are rejected before changing saved data", () => {
  for (const data of [
    null,
    {},
    { ...defaults(), filaments: [] },
    { ...defaults(), electricity: "oops" },
    { ...defaults(), companyLogo: "javascript:alert(1)" },
    { ...defaults(), quotes: [null] },
  ]) {
    assert.throws(() => validateBackup(data));
  }
});
test("unavailable or malformed browser storage falls back without throwing", () => {
  assert.deepEqual(
    readSettings({
      getItem() {
        throw new Error("blocked");
      },
    }),
    defaults(),
  );
  assert.deepEqual(
    readSettings({
      getItem() {
        return "{broken";
      },
    }),
    defaults(),
  );
});
test("CSV keeps quoted text and embedded separators intact", () => {
  const csv = csvFor([
    {
      name: 'Peça "A"; teste',
      qty: 1,
      date: "01/01/2026",
      sale: 10,
      cost: 5,
      profit: 5,
      markup: 100,
    },
  ]);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.ok(csv.includes('"Peça ""A""; teste"'));
});
test("print preview escapes client and item text and does not accept a non-image logo", () => {
  let output;
  let printClick;
  let printed = false;
  const popup = {
    print() {
      printed = true;
    },
    document: {
      open() {},
      write(html) {
        output = html;
      },
      close() {},
      getElementById(id) {
        assert.equal(id, "printQuote");
        return {
          addEventListener(event, listener) {
            assert.equal(event, "click");
            printClick = listener;
          },
        };
      },
    },
  };
  renderPrintQuote(popup, {
    ...defaults(),
    ...discounted([{ qty: 1, sale: 10, cost: 5, profit: 5, fees: 0 }], 0),
    piece: "<script>test</script>",
    clientName: "<script>client</script>",
    clientContact: "",
    quoteNumber: "Prévia",
    notes: '<img onerror="bad">',
    companyLogo: "javascript:bad",
    deliveryDays: 7,
    items: [{ name: "<script>item</script>", qty: 1, unit: 10, sale: 10 }],
  });
  assert.ok(output.includes("&lt;script&gt;client&lt;/script&gt;"));
  assert.ok(output.includes("&lt;script&gt;item&lt;/script&gt;"));
  assert.equal(output.includes("<script>"), false);
  assert.equal(output.includes('src="javascript:'), false);
  assert.equal(output.includes("onclick="), false);
  printClick();
  assert.equal(printed, true);
});
