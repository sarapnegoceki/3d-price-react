import {
  CATALOG_REVIEWED_AT,
  PRINTER_CATALOG,
  findCatalogPrinter,
  printerCatalogId,
} from "./printer-catalog.js";

const brands = [...new Set(PRINTER_CATALOG.map((printer) => printer.brand))];

export default function PrinterPicker({ studio }) {
  const {
    canSave,
    settings,
    result,
    fieldProps,
    presetProps,
    setPrinterPowerVariant,
    restorePrinterPower,
  } = studio;
  const printer = result.pr;
  const model = findCatalogPrinter(printer.catalogId);
  const reviewedDate = (model?.reviewedAt || CATALOG_REVIEWED_AT)
    .split("-")
    .reverse()
    .join("/");
  const variant =
    model?.powerVariants.find((item) => item.id === printer.powerVariant) ||
    model?.powerVariants[0];
  const expectedWatts = model?.averagePower?.watts ?? variant?.watts;
  const usesOfficialPower =
    model &&
    printer.powerBasis ===
      (model.averagePower ? "official-average" : "rated") &&
    printer.watts === expectedWatts;
  const personalPrinters = settings.printers.filter(
    (item) =>
      !PRINTER_CATALOG.some((entry) => item.id === printerCatalogId(entry.id)),
  );

  return (
    <div className="printer-picker full">
      <div className="form-grid">
        <label>
          Impressora
          <select id="printer" {...fieldProps("printer")}>
            {personalPrinters.length > 0 && (
              <optgroup
                label={canSave ? "Minhas impressoras" : "Informar manualmente"}
              >
                {personalPrinters.map((item) => (
                  <option key={item.id} value={item.id}>
                    {canSave ? item.name : "Outra / informar manualmente"}
                  </option>
                ))}
              </optgroup>
            )}
            {brands.map((brand) => (
              <optgroup key={brand} label={brand}>
                {PRINTER_CATALOG.filter((entry) => entry.brand === brand).map(
                  (entry) => (
                    <option key={entry.id} value={printerCatalogId(entry.id)}>
                      {entry.brand} {entry.model}
                    </option>
                  ),
                )}
              </optgroup>
            ))}
          </select>
        </label>
        <label>
          Potência usada no cálculo (W)
          <input
            id="printerWatts"
            type="number"
            min="0"
            step="1"
            aria-describedby="printerPowerHelp"
            {...presetProps("printer", "watts")}
          />
        </label>
        {!canSave && !model && (
          <label className="full">
            Nome da impressora
            <input
              id="printerName"
              maxLength="100"
              {...presetProps("printer", "name")}
            />
          </label>
        )}
        {model && !model.averagePower && model.powerVariants.length > 1 && (
          <label className="full">
            Tensão de referência da ficha técnica
            <select
              id="printerPowerVariant"
              value={variant.id}
              onChange={(event) => setPrinterPowerVariant(event.target.value)}
            >
              {model.powerVariants.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label} · {item.watts} W nominais
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <p className="helper printer-power-help" id="printerPowerHelp">
        {usesOfficialPower
          ? model.averagePower
            ? `Referência: média de ${model.averagePower.watts} W em ensaio com PLA. O consumo varia com material, temperaturas e acessórios.`
            : "Referência inicial: potência nominal da marca, não consumo médio. Ela pode superestimar o custo de energia; ajuste para a média medida na sua impressora."
          : "Use o consumo médio medido ou sua própria estimativa. Valores personalizados aqui não representam uma medição oficial do fabricante."}
      </p>
      {model && (
        <details className="printer-specs">
          <summary>
            Especificações oficiais · {model.brand} {model.model}
          </summary>
          <dl>
            <div>
              <dt>Volume de impressão (L × P × A)</dt>
              <dd>{model.buildVolume.join(" × ")} mm</dd>
            </div>
            <div>
              <dt>
                {model.maxTravelSpeed
                  ? "Velocidade máxima de impressão"
                  : "Velocidade máxima declarada"}
              </dt>
              <dd>{model.maxSpeed} mm/s</dd>
            </div>
            {model.maxTravelSpeed && (
              <div>
                <dt>Velocidade máxima de deslocamento</dt>
                <dd>{model.maxTravelSpeed} mm/s</dd>
              </div>
            )}
            <div>
              <dt>
                {model.powerKind === "maximum"
                  ? "Potência máxima"
                  : "Potência nominal"}
              </dt>
              <dd>
                {model.powerVariants
                  .map((item) => `${item.watts} W (${item.label})`)
                  .join(" · ")}
              </dd>
            </div>
            {model.averagePower && (
              <div>
                <dt>Média de ensaio</dt>
                <dd>
                  {model.averagePower.watts} W · {model.averagePower.conditions}
                </dd>
              </div>
            )}
          </dl>
          <p className="helper">
            A velocidade máxima não determina o tempo da peça. Use o tempo
            informado pelo fatiador. Secadores e acessórios externos podem
            exigir um acréscimo na estimativa de energia.
          </p>
          <div className="printer-source-links">
            {model.sources.map((source) => (
              <a
                key={source.url}
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {source.label} ↗
              </a>
            ))}
          </div>
          <p className="helper">Dados consultados em {reviewedDate}.</p>
          {!usesOfficialPower && (
            <button
              type="button"
              className="outline"
              onClick={restorePrinterPower}
            >
              Restaurar referência do fabricante
            </button>
          )}
        </details>
      )}
    </div>
  );
}
