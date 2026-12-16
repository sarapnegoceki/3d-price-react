import { useState } from "react";
import { money, positive } from "../../shared/calculator.js";
import { defaults, validLogo, validateBackup } from "../../shared/workspace.js";
import { download, readFileAsDataUrl } from "../services/browserService.js";

export default function useSettingsViewModel({
  settings,
  setSettings,
  canSave,
  requireAccount,
  notify,
  selectPreset,
  onBack,
}) {
  const [fields, setFields] = useState({
    newFilName: "",
    newFilPrice: "",
    newPrinterName: "",
    newPrinterWatts: "",
    newPrinterWear: "",
  });
  const newProps = (id) => ({
    value: fields[id],
    onChange: (event) =>
      setFields((previous) => ({ ...previous, [id]: event.target.value })),
  });
  function addFilament() {
    if (!requireAccount()) return;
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
    selectPreset("filament", id);
    setFields((previous) => ({ ...previous, newFilName: "", newFilPrice: "" }));
    notify("Filamento cadastrado!");
  }
  function addPrinter() {
    if (!requireAccount()) return;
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
    selectPreset("printer", id);
    setFields((previous) => ({
      ...previous,
      newPrinterName: "",
      newPrinterWatts: "",
      newPrinterWear: "",
    }));
    notify("Impressora cadastrada!");
  }
  function removePreset(kind, id) {
    if (!requireAccount()) return;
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
    if (!requireAccount()) return;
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
    if (!requireAccount()) return;
    const name = window.prompt("Nome da impressora:", pr.name);
    if (name === null) return;
    const watts = window.prompt("Potência usada no cálculo (W):", pr.watts);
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
        const edited = {
          ...item,
          name: name.trim(),
          watts: Number(watts),
          ...(Number(watts) !== item.watts ? { powerBasis: "custom" } : {}),
        };
        if (wear.trim() === "") delete edited.wear;
        else edited.wear = Number(wear);
        return edited;
      }),
    }));
  }
  async function uploadLogo(event) {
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
    try {
      const companyLogo = await readFileAsDataUrl(file);
      if (!validLogo(companyLogo)) {
        notify("Logo inválida.");
        return;
      }
      setSettings((previous) => ({ ...previous, companyLogo }));
      notify(
        canSave
          ? "Logo adicionada. Salvando na sua conta…"
          : "Logo pronta para usar no PDF desta aba.",
      );
    } catch {
      notify("Não foi possível ler a logo.");
    }
  }
  function settingProps(id) {
    return {
      value: settings[id],
      onChange: (event) => {
        const value = [
          "companyName",
          "companyPhone",
          "companyContact",
        ].includes(id)
          ? event.target.value
          : positive(event.target.value);
        setSettings((previous) => ({ ...previous, [id]: value }));
      },
    };
  }
  async function importBackup(file) {
    if (!requireAccount()) return;
    if (!file) return;
    try {
      const data = validateBackup(JSON.parse(await file.text()));
      if (
        !window.confirm(
          "Importar este backup substituirá os dados atuais. Continuar?",
        )
      )
        return;
      setSettings(data);
      notify("Backup importado!");
    } catch {
      notify("Não foi possível importar este arquivo.");
    }
  }
  function exportBackup() {
    if (!requireAccount()) return;
    download(
      JSON.stringify(settings, null, 2),
      "3d-price-backup.json",
      "application/json",
    );
    notify("Backup exportado!");
  }
  function resetSettings() {
    if (
      !window.confirm(
        canSave
          ? "Restaurar filamentos, impressoras e custos padrão? Os orçamentos salvos serão mantidos."
          : "Restaurar os valores padrão dos ajustes desta aba?",
      )
    )
      return;
    setSettings((previous) => ({ ...defaults(), quotes: previous.quotes }));
    selectPreset("filament", "pla");
    selectPreset("printer", "a1mini");
    notify("Configurações restauradas!");
  }
  function removeLogo() {
    setSettings((previous) => ({ ...previous, companyLogo: "" }));
  }
  async function onBackupChange(event) {
    const file = event.target.files[0];
    event.target.value = "";
    await importBackup(file);
  }
  return {
    canSave,
    filaments: settings.filaments,
    printers: settings.printers.map((printer) => ({
      ...printer,
      effectiveWear: Number.isFinite(printer.wear)
        ? printer.wear
        : settings.wear,
    })),
    companyLogo: settings.companyLogo,
    formatMoney: money,
    onBack,
    onBackupChange,
    newProps,
    addFilament,
    addPrinter,
    removePreset,
    editFilament,
    editPrinter,
    uploadLogo,
    removeLogo,
    settingProps,
    importBackup,
    exportBackup,
    resetSettings,
  };
}
