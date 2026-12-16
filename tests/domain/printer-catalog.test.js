import assert from "node:assert/strict";
import test from "node:test";
import { calculate, initialDraft } from "../../shared/calculator.js";
import { defaults, validateBackup } from "../../shared/workspace.js";
import {
  PRINTER_CATALOG,
  catalogPower,
  createCatalogPrinter,
  findCatalogPrinter,
} from "../../src/models/printerCatalog.js";

test("catalog references have unique identifiers, usable specifications and official HTTPS sources", () => {
  const ids = new Set();
  for (const model of PRINTER_CATALOG) {
    assert.equal(ids.has(model.id), false);
    ids.add(model.id);
    assert.equal(model.buildVolume.length, 3);
    assert.ok(
      model.buildVolume.every((value) => Number.isFinite(value) && value > 0),
    );
    assert.ok(Number.isFinite(model.maxSpeed) && model.maxSpeed > 0);
    if (model.maxTravelSpeed !== undefined)
      assert.ok(
        Number.isFinite(model.maxTravelSpeed) &&
          model.maxTravelSpeed >= model.maxSpeed,
      );
    assert.ok(["rated", "maximum"].includes(model.powerKind));
    assert.ok(model.powerVariants.length > 0);
    for (const variant of model.powerVariants)
      assert.ok(Number.isFinite(variant.watts) && variant.watts > 0);
    assert.ok(model.sources.length > 0);
    for (const source of model.sources) {
      const url = new URL(source.url);
      assert.equal(url.protocol, "https:");
      assert.ok(
        [
          "bambulab.com",
          "bblcdn.com",
          "creality.com",
          "anycubic.com",
          "elegoo.com",
          "flashforge.com",
        ].some(
          (domain) =>
            url.hostname === domain || url.hostname.endsWith(`.${domain}`),
        ),
        `${model.id} must cite its manufacturer`,
      );
    }
  }
});

test("Bambu profiles use published PLA averages instead of maximum power, without altering legacy presets", () => {
  const settings = defaults();
  assert.equal(settings.printers[0].watts, 100);
  const mini = createCatalogPrinter("bambu-a1-mini");
  const a1 = createCatalogPrinter("bambu-a1");
  assert.equal(mini.watts, 80);
  assert.equal(a1.watts, 95);
  assert.equal(mini.powerBasis, "official-average");
  assert.equal(findCatalogPrinter(mini.catalogId).powerVariants[0].watts, 150);
  const result = calculate(
    initialDraft(),
    { ...settings, printers: [mini] },
    { filament: "pla", printer: mini.id },
  );
  assert.equal(result.pr.name, "Bambu Lab A1 mini");
  assert.equal(result.breakdown.Energia, 3.5 * 0.08 * settings.electricity);
  assert.equal(defaults().printers[0].watts, 100);
});

test("nominal-only models retain their power classification and documented voltage variants", () => {
  const se = createCatalogPrinter("creality-ender-3-v3-se");
  assert.equal(se.watts, 350);
  assert.equal(se.powerBasis, "rated");
  const kobra = findCatalogPrinter("anycubic-kobra-x");
  assert.deepEqual(catalogPower(kobra, "110"), {
    watts: 475,
    powerVariant: "110",
    powerBasis: "rated",
  });
  assert.deepEqual(catalogPower(kobra, "220"), {
    watts: 1450,
    powerVariant: "220",
    powerBasis: "rated",
  });
  assert.equal(createCatalogPrinter("unknown-model"), null);
});

test("printer references and personalized consumption round-trip through existing backups", () => {
  const printer = {
    ...createCatalogPrinter("anycubic-kobra-x"),
    watts: 125,
    powerVariant: "220",
    powerBasis: "custom",
  };
  const restored = validateBackup(
    JSON.parse(JSON.stringify({ ...defaults(), printers: [printer] })),
  );
  assert.deepEqual(restored.printers, [printer]);
  assert.equal(createCatalogPrinter("anycubic-kobra-x").watts, 475);
  assert.equal(
    findCatalogPrinter("anycubic-kobra-x").powerVariants[0].watts,
    475,
  );
});
