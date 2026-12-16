export default function SettingsView({ viewModel }) {
  const {
    canSave,
    filaments,
    printers,
    companyLogo,
    formatMoney: money,
    onBack,
    onBackupChange,
    settingProps,
    exportBackup,
    resetSettings,
    newProps,
    addFilament,
    addPrinter,
    removePreset,
    editFilament,
    editPrinter,
    uploadLogo,
    removeLogo,
  } = viewModel;
  return (
    <section id="settings" className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">SEU ESPAÇO, SUAS REGRAS</p>
          <h1>
            {canSave ? (
              <>
                Configurações <em>fixas.</em>
              </>
            ) : (
              <>
                Ajustes do <em>cálculo.</em>
              </>
            )}
          </h1>
          <p className="subtitle">
            {canSave
              ? "Defina uma vez. Use em todos os próximos cálculos na sua conta."
              : "Personalize os cálculos e o PDF. Os ajustes são descartados ao recarregar a página."}
          </p>
        </div>
      </div>
      <div className="settings-grid">
        {canSave ? (
          <>
            <div className="panel">
              <div className="panel-head">
                <div>
                  <span className="icon-box">◈</span>
                  <strong>Filamentos</strong>
                </div>
              </div>
              <div id="filamentList" className="preset-list">
                {filaments.map((f) => (
                  <div className="preset" key={f.id}>
                    <div>
                      <b>{f.name}</b>
                      <br />
                      <span>{money(f.price)}/kg</span>
                    </div>
                    <div className="preset-actions">
                      <button onClick={() => editFilament(f)}>Editar</button>
                      <button
                        onClick={() => removePreset("filaments", f.id)}
                        aria-label={`Excluir filamento ${f.name}`}
                      >
                        Excluir
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="form-grid">
                <label>
                  Nome
                  <input
                    id="newFilName"
                    placeholder="Ex.: PLA branco"
                    {...newProps("newFilName")}
                  />
                </label>
                <label>
                  Preço por kg (R$)
                  <input
                    id="newFilPrice"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="90,00"
                    {...newProps("newFilPrice")}
                  />
                </label>
              </div>
              <button
                id="addFilament"
                onClick={addFilament}
                className="outline"
              >
                ＋ Adicionar filamento
              </button>
            </div>
            <div className="panel">
              <div className="panel-head">
                <div>
                  <span className="icon-box">⌘</span>
                  <strong>Impressoras</strong>
                </div>
              </div>
              <div id="printerList" className="preset-list">
                {printers.map((p) => (
                  <div className="preset" key={p.id}>
                    <div>
                      <b>{p.name}</b>
                      <br />
                      <span>
                        {p.watts} W no cálculo · Desgaste{" "}
                        {money(p.effectiveWear)}
                        /h
                      </span>
                    </div>
                    <div className="preset-actions">
                      <button onClick={() => editPrinter(p)}>Editar</button>
                      <button
                        onClick={() => removePreset("printers", p.id)}
                        aria-label={`Excluir impressora ${p.name}`}
                      >
                        Excluir
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="form-grid">
                <label>
                  Nome
                  <input
                    id="newPrinterName"
                    placeholder="Ex.: Bambu Lab A1 mini"
                    {...newProps("newPrinterName")}
                  />
                </label>
                <label>
                  Consumo médio (W)
                  <input
                    id="newPrinterWatts"
                    type="number"
                    min="0"
                    step="1"
                    placeholder="100"
                    {...newProps("newPrinterWatts")}
                  />
                </label>
                <label>
                  Custo de desgaste por hora (R$, opcional)
                  <input
                    id="newPrinterWear"
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="Usar custo global"
                    {...newProps("newPrinterWear")}
                  />
                </label>
              </div>
              <button id="addPrinter" onClick={addPrinter} className="outline">
                ＋ Adicionar impressora
              </button>
            </div>
          </>
        ) : (
          <div className="panel span-all">
            <div className="panel-head">
              <div>
                <span className="icon-box">◈</span>
                <strong>Filamento e impressora deste cálculo</strong>
              </div>
            </div>
            <p className="helper">
              Ajuste o nome, o preço do filamento e o consumo da impressora
              diretamente na calculadora. Entre com Google para cadastrar seus
              filamentos e impressoras e reutilizá-los depois.
            </p>
            <button className="outline" onClick={onBack}>
              Ajustar na calculadora
            </button>
          </div>
        )}
        <div className="panel span-all">
          <div className="panel-head">
            <div>
              <span className="icon-box">% </span>
              <strong>Taxas dos marketplaces</strong>
            </div>
            <span className="tag">EDITÁVEIS</span>
          </div>
          <p className="helper">
            Percentuais são estimativas e dependem do anúncio, categoria e
            cadastro. Ajuste conforme o painel de vendedor. Na Shopee, faixas de
            preço podem alterar a taxa fixa por item.
          </p>
          <div className="form-grid settings-fields">
            <label>
              Mercado Livre: comissão (%)
              <input
                id="mlRate"
                type="number"
                min="0"
                max="95"
                step="0.1"
                {...settingProps("mlRate")}
              />
            </label>
            <label>
              Mercado Livre: tarifa fixa por unidade (R$)
              <input
                id="mlFixed"
                type="number"
                min="0"
                step="0.01"
                {...settingProps("mlFixed")}
              />
            </label>
            <label>
              Shopee: percentual adicional (%)
              <input
                id="shopeeExtra"
                type="number"
                min="0"
                max="95"
                step="0.1"
                {...settingProps("shopeeExtra")}
              />
            </label>
            <label>
              Shopee: taxa adicional por unidade (R$)
              <input
                id="shopeeFixedExtra"
                type="number"
                min="0"
                step="0.01"
                {...settingProps("shopeeFixedExtra")}
              />
            </label>
          </div>
          <p className="helper">
            Mercado Livre: configure também custos de frete subsidiado em
            “Outras despesas”, se aplicável. Shopee: tabela de referência CNPJ
            por faixas, revisada em outubro de 2026, com ajustes adicionais
            opcionais.
          </p>
        </div>
        <div className="panel span-all">
          <div className="panel-head">
            <div>
              <span className="icon-box">✦</span>
              <strong>Identidade visual do orçamento</strong>
            </div>
          </div>
          <div className="form-grid">
            <label>
              Nome da empresa
              <input
                id="companyName"
                maxLength="90"
                placeholder="Sua empresa 3D"
                {...settingProps("companyName")}
              />
            </label>
            <label>
              WhatsApp comercial (opcional)
              <input
                id="companyPhone"
                maxLength="50"
                placeholder="(11) 99999-9999"
                {...settingProps("companyPhone")}
              />
            </label>
            <label>
              Contato ou Instagram (opcional)
              <input
                id="companyContact"
                maxLength="100"
                placeholder="@seuinstagram"
                {...settingProps("companyContact")}
              />
            </label>
            <label>
              Validade (dias)
              <input
                id="quoteValidity"
                type="number"
                min="1"
                max="365"
                step="1"
                {...settingProps("quoteValidity")}
              />
            </label>
            <label className="full">
              Envie sua logo para o PDF (PNG/JPG/WebP, até 1 MB)
              <input
                id="companyLogo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={uploadLogo}
              />
            </label>
          </div>
          <div id="logoPreview" className="logo-preview">
            {companyLogo ? (
              <img src={companyLogo} alt="Logo atual" />
            ) : (
              "Nenhuma logo selecionada"
            )}
          </div>
          <button id="removeLogo" onClick={removeLogo} className="outline">
            Remover logo
          </button>
          <p className="helper" style={{ marginTop: 15 }}>
            Nome da empresa e logo serão exibidos no PDF.{" "}
            {canSave
              ? "Salvos na sua conta."
              : "Disponíveis só nesta aba. Entre com Google para guardar sua identidade visual."}
          </p>
        </div>
        <div className="panel span-all">
          <div className="panel-head">
            <div>
              <span className="icon-box">⚙</span>
              <strong>
                {canSave
                  ? "Custos e margens padrão"
                  : "Custos e margens do cálculo"}
              </strong>
            </div>
            <span className="tag">
              {canSave ? "SALVA AUTOMATICAMENTE" : "SÓ NESTA ABA"}
            </span>
          </div>
          <div className="form-grid settings-fields">
            <label>
              Energia elétrica (R$/kWh)
              <input
                id="electricity"
                type="number"
                min="0"
                step="0.01"
                {...settingProps("electricity")}
              />
            </label>
            <label>
              Desgaste da impressora (R$/h)
              <input
                id="wear"
                type="number"
                min="0"
                step="0.01"
                {...settingProps("wear")}
              />
            </label>
            <label>
              Valor da mão de obra (R$/h)
              <input
                id="laborRate"
                type="number"
                min="0"
                step="0.01"
                {...settingProps("laborRate")}
              />
            </label>
            <label>
              Markup sobre o custo (%)
              <input
                id="markup"
                type="number"
                min="0"
                step="1"
                {...settingProps("markup")}
              />
            </label>
          </div>
          <p className="helper">
            Markup de 100% significa preço de venda igual a 2× o custo. Não é o
            mesmo que margem de lucro de 100%.
          </p>
          <div className="settings-bottom">
            {canSave && (
              <>
                <button
                  id="exportBackup"
                  onClick={exportBackup}
                  className="outline"
                >
                  ↓ Exportar backup
                </button>
                <label className="import-btn">
                  ↑ Importar backup
                  <input
                    type="file"
                    id="importBackup"
                    accept="application/json,.json"
                    hidden
                    onChange={onBackupChange}
                  />
                </label>
              </>
            )}
            <button
              id="resetSettings"
              onClick={resetSettings}
              className="danger"
            >
              Restaurar padrões
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
