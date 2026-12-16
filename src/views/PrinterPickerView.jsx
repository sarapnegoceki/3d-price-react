export default function PrinterPickerView({ viewModel }) {
  const {
    groups,
    printerField,
    wattsField,
    nameField,
    showManualName,
    voltageOptions,
    voltageField,
    powerHelp,
    specifications,
    restorePower,
  } = viewModel;
  return (
    <div className="printer-picker full">
      <div className="form-grid">
        <label>
          Impressora
          <select id="printer" {...printerField}>
            {groups.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.options.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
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
            {...wattsField}
          />
        </label>
        {showManualName && (
          <label className="full">
            Nome da impressora
            <input id="printerName" maxLength="100" {...nameField} />
          </label>
        )}
        {voltageOptions.length > 0 && (
          <label className="full">
            Tensão de referência da ficha técnica
            <select id="printerPowerVariant" {...voltageField}>
              {voltageOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label} · {item.watts} W nominais
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <p className="helper printer-power-help" id="printerPowerHelp">
        {powerHelp}
      </p>
      {specifications && (
        <details className="printer-specs">
          <summary>Especificações oficiais · {specifications.title}</summary>
          <dl>
            {specifications.rows.map((row) => (
              <div key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
          <p className="helper">
            A velocidade máxima não determina o tempo da peça. Use o tempo
            informado pelo fatiador. Secadores e acessórios externos podem
            exigir um acréscimo na estimativa de energia.
          </p>
          <div className="printer-source-links">
            {specifications.sources.map((source) => (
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
          <p className="helper">
            Dados consultados em {specifications.reviewedDate}.
          </p>
          {specifications.canRestore && (
            <button type="button" className="outline" onClick={restorePower}>
              Restaurar referência do fabricante
            </button>
          )}
        </details>
      )}
    </div>
  );
}
