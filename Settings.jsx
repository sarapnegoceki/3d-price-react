import { money, validLogo } from "./model.js";

export default function Settings({ studio }) {
  const {
    settings,
    setSettings,
    settingProps,
    notify,
    importBackup,
    exportBackup,
    resetSettings,
  } = studio;
  const { newFields: fields, setNewFields: setFields } = studio;
  const newProps = (id) => ({
    value: fields[id],
    onChange: (event) =>
      setFields((previous) => ({ ...previous, [id]: event.target.value })),
  });
  function addFilament() {
    const name = fields.newFilName.trim(),
      price = Number(fields.newFilPrice);
    if (!name || !Number.isFinite(price) || price <= 0) {
      notify("Informe nome e preço por kg maior que zero.");
      return;
    }
    const id = "f" + crypto.randomUUID();
    setSettings((previous) => ({
      ...previous,
      filaments: [...previous.filaments, { id, name, price }],
    }));
    studio.selectPreset("filament", id);
    setFields((previous) => ({ ...previous, newFilName: "", newFilPrice: "" }));
    notify("Filamento cadastrado!");
  }
  function addPrinter() {
    const name = fields.newPrinterName.trim(),
      watts = Number(fields.newPrinterWatts),
      raw = fields.newPrinterWear;
    if (!name || !Number.isFinite(watts) || watts <= 0) {
      notify("Informe nome e consumo médio maior que zero.");
      return;
    }
    const wear = raw === "" ? null : Number(raw);
    if (wear !== null && (!Number.isFinite(wear) || wear < 0)) {
      notify("Desgaste inválido.");
      return;
    }
    const id = "p" + crypto.randomUUID();
    setSettings((previous) => ({
      ...previous,
      printers: [
        ...previous.printers,
        { id, name, watts, ...(wear === null ? {} : { wear }) },
      ],
    }));
    studio.selectPreset("printer", id);
    setFields((previous) => ({
      ...previous,
      newPrinterName: "",
      newPrinterWatts: "",
      newPrinterWear: "",
    }));
    notify("Impressora cadastrada!");
  }
  function removePreset(kind, id) {
    if (settings[kind].length === 1) {
      notify(
        kind === "filaments"
          ? "Mantenha pelo menos um filamento."
          : "Mantenha pelo menos uma impressora.",
      );
      return;
    }
    setSettings((previous) => ({
      ...previous,
      [kind]: previous[kind].filter((item) => item.id !== id),
    }));
  }
  function editFilament(f) {
    const name = window.prompt("Nome do filamento:", f.name);
    if (name === null) return;
    const price = window.prompt("Preço por kg (R$):", f.price);
    if (price === null) return;
    if (!name.trim() || !Number.isFinite(Number(price)) || Number(price) <= 0) {
      notify("Informe nome e preço válidos.");
      return;
    }
    setSettings((previous) => ({
      ...previous,
      filaments: previous.filaments.map((item) =>
        item.id === f.id
          ? { ...item, name: name.trim(), price: Number(price) }
          : item,
      ),
    }));
  }
  function editPrinter(pr) {
    const name = window.prompt("Nome da impressora:", pr.name);
    if (name === null) return;
    const watts = window.prompt("Consumo médio (W):", pr.watts);
    if (watts === null) return;
    const wear = window.prompt(
      "Desgaste por hora (R$). Em branco para usar custo global:",
      Number.isFinite(pr.wear) ? pr.wear : "",
    );
    if (wear === null) return;
    if (
      !name.trim() ||
      !Number.isFinite(Number(watts)) ||
      Number(watts) <= 0 ||
      (wear.trim() !== "" &&
        (!Number.isFinite(Number(wear)) || Number(wear) < 0))
    ) {
      notify("Dados da impressora inválidos.");
      return;
    }
    setSettings((previous) => ({
      ...previous,
      printers: previous.printers.map((item) => {
        if (item.id !== pr.id) return item;
        const edited = { ...item, name: name.trim(), watts: Number(watts) };
        if (wear.trim() === "") delete edited.wear;
        else edited.wear = Number(wear);
        return edited;
      }),
    }));
  }
  function uploadLogo(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    if (
      file.size > 1024 * 1024 ||
      !["image/png", "image/jpeg", "image/webp"].includes(file.type)
    ) {
      notify("Logo deve ser PNG, JPG ou WebP de até 1 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => notify("Não foi possível ler a logo.");
    reader.onload = () => {
      const companyLogo = String(reader.result);
      if (!validLogo(companyLogo)) {
        notify("Logo inválida.");
        return;
      }
      setSettings((previous) => ({ ...previous, companyLogo }));
      notify("Logo salva!");
    };
    reader.readAsDataURL(file);
  }
  return (
    <section id="settings" className="page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">SEU ESPAÇO, SUAS REGRAS</p>
          <h1>
            Configurações <em>fixas.</em>
          </h1>
          <p className="subtitle">
            Defina uma vez. Use em todos os próximos cálculos{" "}
            {studio.workspace.ownerId ? "na sua conta" : "neste navegador"}.
          </p>
        </div>
      </div>
      <div className="settings-grid">
        <div className="panel">
          <div className="panel-head">
            <div>
              <span className="icon-box">◈</span>
              <strong>Filamentos</strong>
            </div>
          </div>
          <div id="filamentList" className="preset-list">
            {settings.filaments.map((f) => (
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
          <button id="addFilament" onClick={addFilament} className="outline">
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
            {settings.printers.map((p) => (
              <div className="preset" key={p.id}>
                <div>
                  <b>{p.name}</b>
                  <br />
                  <span>
                    {p.watts} W · Desgaste{" "}
                    {money(Number.isFinite(p.wear) ? p.wear : settings.wear)}/h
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
            {settings.companyLogo ? (
              <img src={settings.companyLogo} alt="Logo atual" />
            ) : (
              "Nenhuma logo cadastrada"
            )}
          </div>
          <button
            id="removeLogo"
            onClick={() =>
              setSettings((previous) => ({ ...previous, companyLogo: "" }))
            }
            className="outline"
          >
            Remover logo
          </button>
          <p className="helper" style={{ marginTop: 15 }}>
            Nome da empresa e logo serão exibidos no PDF.{" "}
            {studio.workspace.ownerId
              ? "Salvos na sua conta no servidor local."
              : "Salvos apenas neste navegador."}
          </p>
        </div>
        <div className="panel span-all">
          <div className="panel-head">
            <div>
              <span className="icon-box">⚙</span>
              <strong>Custos e margens padrão</strong>
            </div>
            <span className="tag">SALVA AUTOMATICAMENTE</span>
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
                onChange={async (event) => {
                  const file = event.target.files[0];
                  event.target.value = "";
                  await importBackup(file);
                }}
              />
            </label>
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
