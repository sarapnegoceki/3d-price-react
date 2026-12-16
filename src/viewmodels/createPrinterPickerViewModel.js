import {
  CATALOG_REVIEWED_AT,
  PRINTER_CATALOG,
  findCatalogPrinter,
  printerCatalogId,
} from "../models/printerCatalog.js";

const catalogGroups = [
  ...new Set(PRINTER_CATALOG.map((model) => model.brand)),
].map((brand) => ({
  label: brand,
  options: PRINTER_CATALOG.filter((model) => model.brand === brand).map(
    (model) => ({
      id: printerCatalogId(model.id),
      label: brand + " " + model.model,
    }),
  ),
}));

export default function createPrinterPickerViewModel({
  calculator,
  settings,
  canSave,
}) {
  const printer = calculator.result.pr;
  const model = findCatalogPrinter(printer.catalogId);
  const variant =
    model?.powerVariants.find((item) => item.id === printer.powerVariant) ||
    model?.powerVariants[0];
  const usesOfficialPower = Boolean(
    model &&
    printer.powerBasis ===
      (model.averagePower ? "official-average" : "rated") &&
    printer.watts === (model.averagePower?.watts ?? variant?.watts),
  );
  const personalPrinters = settings.printers
    .filter(
      (item) =>
        !PRINTER_CATALOG.some(
          (entry) => item.id === printerCatalogId(entry.id),
        ),
    )
    .map((item) => ({
      id: item.id,
      label: canSave ? item.name : "Outra / informar manualmente",
    }));
  const rows = model
    ? [
        {
          label: "Volume de impressão (L × P × A)",
          value: model.buildVolume.join(" × ") + " mm",
        },
        {
          label: model.maxTravelSpeed
            ? "Velocidade máxima de impressão"
            : "Velocidade máxima declarada",
          value: model.maxSpeed + " mm/s",
        },
        ...(model.maxTravelSpeed
          ? [
              {
                label: "Velocidade máxima de deslocamento",
                value: model.maxTravelSpeed + " mm/s",
              },
            ]
          : []),
        {
          label:
            model.powerKind === "maximum"
              ? "Potência máxima"
              : "Potência nominal",
          value: model.powerVariants
            .map((item) => item.watts + " W (" + item.label + ")")
            .join(" · "),
        },
        ...(model.averagePower
          ? [
              {
                label: "Média de ensaio",
                value:
                  model.averagePower.watts +
                  " W · " +
                  model.averagePower.conditions,
              },
            ]
          : []),
      ]
    : [];
  return {
    groups: [
      ...(personalPrinters.length
        ? [
            {
              label: canSave ? "Minhas impressoras" : "Informar manualmente",
              options: personalPrinters,
            },
          ]
        : []),
      ...catalogGroups,
    ],
    printerField: calculator.fieldProps("printer"),
    wattsField: calculator.presetProps("printer", "watts"),
    nameField: calculator.presetProps("printer", "name"),
    showManualName: !canSave && !model,
    voltageOptions:
      model && !model.averagePower && model.powerVariants.length > 1
        ? model.powerVariants
        : [],
    voltageField: {
      value: variant?.id || "",
      onChange: (event) =>
        calculator.setPrinterPowerVariant(event.target.value),
    },
    powerHelp: usesOfficialPower
      ? model.averagePower
        ? "Referência: média de " +
          model.averagePower.watts +
          " W em ensaio com PLA. O consumo varia com material, temperaturas e acessórios."
        : "Referência inicial: potência nominal da marca, não consumo médio. Ela pode superestimar o custo de energia; ajuste para a média medida na sua impressora."
      : "Use o consumo médio medido ou sua própria estimativa. Valores personalizados aqui não representam uma medição oficial do fabricante.",
    specifications: model
      ? {
          title: model.brand + " " + model.model,
          rows,
          sources: model.sources,
          reviewedDate: (model.reviewedAt || CATALOG_REVIEWED_AT)
            .split("-")
            .reverse()
            .join("/"),
          canRestore: !usesOfficialPower,
        }
      : null,
    restorePower: calculator.restorePrinterPower,
  };
}
