import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  calculate,
  csvFor,
  defaults,
  discounted,
  formatDuration,
  initialDraft,
  inputFields,
  money,
  positive,
  validDuration,
  validateBackup,
} from "./model.js";
import {
  catalogPower,
  createCatalogPrinter,
  findCatalogPrinter,
} from "./printer-catalog.js";

export function download(data, name, type) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export default function useStudio(workspace) {
  const { settings, setSettings } = workspace;
  const canSave = Boolean(workspace.ownerId && workspace.loaded);
  const [draft, setDraft] = useState(initialDraft);
  const [newFields, setNewFields] = useState({
    newFilName: "",
    newFilPrice: "",
    newPrinterName: "",
    newPrinterWatts: "",
    newPrinterWear: "",
  });
  const [selection, setSelection] = useState(() => ({
    filament: settings.filaments[0].id,
    printer: settings.printers[0].id,
  }));
  const [quoteItems, setQuoteItems] = useState([]);
  const [editingIndex, setEditingIndex] = useState(-1);
  const [currentQuoteId, setCurrentQuoteId] = useState("");
  const [page, setPage] = useState("calculator");
  const [toast, setToast] = useState("");
  const toastTimer = useRef();
  const nameRef = useRef();
  const hoursRef = useRef();
  const notify = useCallback((message) => {
    clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(""), 3200);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [page]);
  const selected = {
    filament: settings.filaments.some((f) => f.id === selection.filament)
      ? selection.filament
      : settings.filaments[0].id,
    printer: settings.printers.some((p) => p.id === selection.printer)
      ? selection.printer
      : settings.printers[0].id,
  };
  const result = useMemo(
    () => calculate(draft, settings, selected),
    [draft, settings, selected.filament, selected.printer],
  );
  function requireAccount() {
    if (canSave) return true;
    notify("Entre com Google para guardar seus dados na conta.");
    return false;
  }
  function navigate(nextPage) {
    if (nextPage === "history" && !requireAccount()) return;
    setPage(nextPage);
  }
  // Guest values live only in React state and can still be used in PDFs.
  function presetProps(kind, field) {
    const key = kind === "filament" ? "filaments" : "printers";
    const preset = settings[key].find((item) => item.id === selected[kind]);
    return {
      value: preset[field],
      onChange: (event) => {
        const value =
          field === "name" ? event.target.value : positive(event.target.value);
        setSettings((previous) => ({
          ...previous,
          [key]: previous[key].map((item) =>
            item.id === preset.id
              ? {
                  ...item,
                  [field]: value,
                  ...(kind === "printer" && field === "watts"
                    ? { powerBasis: "custom" }
                    : {}),
                }
              : item,
          ),
        }));
      },
    };
  }
  function selectPrinter(id) {
    if (id.startsWith("catalog:")) {
      const printer = createCatalogPrinter(id.slice("catalog:".length));
      if (!printer) return;
      // The public catalog is bundled once. Only a selected model enters the
      // current workspace; visitors keep it in memory and signed-in users save it.
      setSettings((previous) =>
        previous.printers.some((item) => item.id === id)
          ? previous
          : { ...previous, printers: [...previous.printers, printer] },
      );
    } else if (!settings.printers.some((printer) => printer.id === id)) return;
    setSelection((previous) => ({ ...previous, printer: id }));
  }
  function setPrinterPowerVariant(variantId) {
    const model = findCatalogPrinter(result.pr.catalogId);
    if (!model) return;
    const reference = catalogPower(model, variantId);
    setSettings((previous) => ({
      ...previous,
      printers: previous.printers.map((printer) =>
        printer.id === selected.printer
          ? { ...printer, ...reference }
          : printer,
      ),
    }));
  }
  function restorePrinterPower() {
    setPrinterPowerVariant(result.pr.powerVariant);
  }
  function fieldProps(id) {
    if (id === "filament" || id === "printer")
      return {
        value: selected[id],
        onChange: (event) => {
          if (id === "printer") return selectPrinter(event.target.value);
          setSelection((previous) => ({
            ...previous,
            [id]: event.target.value,
          }));
        },
      };
    return {
      value: draft[id],
      ...(id === "pieceName"
        ? { ref: nameRef }
        : id === "hours"
          ? { ref: hoursRef }
          : {}),
      onChange: (event) =>
        setDraft((previous) => ({
          ...previous,
          [id]:
            id === "hours"
              ? formatDuration(event.target.value)
              : event.target.value,
        })),
    };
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
  function checkQuote() {
    if (!validDuration(draft.hours)) {
      notify("Informe o tempo no formato HH:MM, por exemplo 02:35.");
      hoursRef.current?.focus();
      return false;
    }
    if (!Number.isFinite(result.sale) || result.sale < 0) {
      notify("Verifique as taxas para calcular um preço válido.");
      return false;
    }
    return true;
  }
  function currentItem() {
    return {
      name: draft.pieceName.trim() || "Peça sem nome",
      qty: result.qty,
      unit: result.unit,
      sale: result.sale,
      cost: result.cost,
      profit: result.profit,
      fees: result.fees,
      filament: result.fil.name,
      printer: result.pr.name,
      channel: result.channel,
      inputs: Object.fromEntries(inputFields.map((id) => [id, draft[id]])),
      filamentId: selected.filament,
      printerId: selected.printer,
    };
  }
  function clientData() {
    return {
      clientName: draft.clientName.trim(),
      clientContact: draft.clientContact.trim(),
      discount: positive(draft.quoteDiscount),
      deliveryDays: Math.floor(positive(draft.deliveryDays)),
      notes: draft.quoteNotes.trim(),
    };
  }
  function loadItem(item) {
    setDraft((previous) => ({
      ...previous,
      ...Object.fromEntries(
        inputFields
          .filter((id) => item.inputs?.[id] !== undefined)
          .map((id) => [id, String(item.inputs[id])]),
      ),
      pieceName: item.name,
      channel: item.channel || "direct",
    }));
    setSelection((previous) => ({
      filament: settings.filaments.some((f) => f.id === item.filamentId)
        ? item.filamentId
        : previous.filament,
      printer: settings.printers.some((p) => p.id === item.printerId)
        ? item.printerId
        : previous.printer,
    }));
  }
  function addItem() {
    if (!checkQuote()) return;
    setQuoteItems((items) =>
      editingIndex >= 0
        ? items.map((item, index) =>
            index === editingIndex ? currentItem() : item,
          )
        : [...items, currentItem()],
    );
    notify(
      editingIndex >= 0
        ? "Peça atualizada!"
        : "Peça adicionada. Agora preencha a próxima peça.",
    );
    setEditingIndex(-1);
    setDraft((previous) => ({ ...previous, pieceName: "" }));
    nameRef.current?.focus();
  }
  function editItem(index) {
    setEditingIndex(index);
    loadItem(quoteItems[index]);
    nameRef.current?.focus();
  }
  function removeItem(index) {
    setQuoteItems((items) => items.filter((_, i) => i !== index));
    setEditingIndex((current) =>
      current === index ? -1 : current > index ? current - 1 : current,
    );
  }
  function clearItems() {
    setQuoteItems([]);
    setEditingIndex(-1);
    setCurrentQuoteId("");
    notify("Lista de peças limpa.");
  }
  function saveQuote() {
    if (!requireAccount()) return;
    if (!quoteItems.length && !checkQuote()) return;
    const items = quoteItems.length
      ? quoteItems.map((item) => ({ ...item }))
      : [currentItem()];
    const amounts = discounted(items, draft.quoteDiscount);
    if (!Number.isFinite(amounts.sale)) {
      notify("Verifique os valores do orçamento.");
      return;
    }
    const id = currentQuoteId || "q" + crypto.randomUUID();
    const quote = {
      id,
      name:
        items.length === 1
          ? items[0].name
          : `Orçamento com ${items.length} peças diferentes`,
      date: new Date().toLocaleString("pt-BR"),
      qty: amounts.qty,
      filament: items.length === 1 ? items[0].filament : "Diversos",
      printer: items.length === 1 ? items[0].printer : "Diversas",
      cost: amounts.cost,
      sale: amounts.finalSale,
      profit: amounts.profit - amounts.discount,
      markup: settings.markup,
      fees: amounts.fees,
      channel: items.length === 1 ? items[0].channel : "Misto",
      items,
      ...clientData(),
    };
    setSettings((previous) => ({
      ...previous,
      quotes: [quote, ...previous.quotes.filter((q) => q.id !== id)],
    }));
    setCurrentQuoteId(id);
    notify("Orçamento adicionado. Salvando na sua conta…");
  }
  function openQuote(quote, duplicate = false) {
    if (!requireAccount()) return;
    setQuoteItems((quote.items || []).map((item) => ({ ...item })));
    setEditingIndex(-1);
    setCurrentQuoteId(duplicate ? "" : quote.id);
    if (quote.items?.[0]) loadItem(quote.items[0]);
    setDraft((previous) => ({
      ...previous,
      clientName: quote.clientName || "",
      clientContact: quote.clientContact || "",
      quoteDiscount: String(quote.discount || 0),
      deliveryDays: String(quote.deliveryDays ?? 7),
      quoteNotes: quote.notes || "",
    }));
    setPage("calculator");
    notify(
      duplicate
        ? "Cópia pronta para salvar como novo orçamento."
        : "Orçamento carregado para edição.",
    );
  }
  function deleteQuote(id) {
    if (!requireAccount()) return;
    if (window.confirm("Excluir este orçamento?"))
      setSettings((previous) => ({
        ...previous,
        quotes: previous.quotes.filter((q) => q.id !== id),
      }));
  }
  async function printQuote() {
    if (!quoteItems.length && !checkQuote()) return;
    const items = quoteItems.length ? quoteItems : [currentItem()];
    const amounts = discounted(items, draft.quoteDiscount);
    if (!Number.isFinite(amounts.sale)) {
      notify("Verifique as taxas para calcular um preço válido.");
      return;
    }
    // Open synchronously inside the user gesture so browsers permit the print window.
    const popup = window.open("", "_blank");
    if (!popup) {
      notify("Permita pop-ups para abrir o orçamento em PDF.");
      return;
    }
    popup.opener = null;
    try {
      const { renderPrintQuote } = await import("./documents.js");
      if (popup.closed) return;
      renderPrintQuote(popup, {
        ...amounts,
        ...clientData(),
        quoteNumber: currentQuoteId || "Prévia",
        items,
        piece:
          items.length === 1
            ? items[0].name
            : `${items.length} peças diferentes`,
        companyName: settings.companyName || "Meu Estúdio 3D",
        companyPhone: settings.companyPhone,
        companyContact: settings.companyContact,
        companyLogo: settings.companyLogo,
        quoteValidity: Math.max(1, Number(settings.quoteValidity) || 7),
      });
      notify("Orçamento aberto. Selecione “Salvar como PDF” ao imprimir.");
    } catch {
      popup.close();
      notify("Não foi possível abrir o orçamento. Tente novamente.");
    }
  }
  async function copySummary() {
    const summary = `ORÇAMENTO 3D PRICE\nPeça: ${draft.pieceName.trim() || "Peça sem nome"}\nQuantidade: ${result.qty}\nFilamento: ${result.fil.name}\nImpressora: ${result.pr.name}\nCusto total: ${money(result.cost)}\nPreço sugerido total: ${money(result.sale)}\nPreço por peça: ${money(result.unit)}\nLucro bruto estimado: ${money(result.profit)}\nCanal: ${result.channel}\nTaxas: ${money(result.fees)}\nMarkup sobre custo: ${result.markup}%`;
    try {
      await navigator.clipboard.writeText(summary);
      notify("Resumo copiado!");
    } catch {
      const field = document.createElement("textarea");
      field.value = summary;
      document.body.appendChild(field);
      field.select();
      const ok = document.execCommand("copy");
      field.remove();
      notify(ok ? "Resumo copiado!" : "O navegador não permitiu copiar.");
    }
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
  function exportCsv() {
    if (!requireAccount()) return;
    download(
      csvFor(settings.quotes),
      "3d-price-orcamentos.csv",
      "text/csv;charset=utf-8",
    );
    notify("CSV exportado!");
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
    setSelection({ filament: "pla", printer: "a1mini" });
    notify("Configurações restauradas!");
  }
  function selectPreset(kind, id) {
    setSelection((previous) => ({ ...previous, [kind]: id }));
  }
  return {
    workspace,
    canSave,
    requireAccount,
    settings,
    setSettings,
    newFields,
    setNewFields,
    selectPreset,
    draft,
    result,
    fieldProps,
    presetProps,
    setPrinterPowerVariant,
    restorePrinterPower,
    settingProps,
    page,
    setPage: navigate,
    toast,
    notify,
    quoteItems,
    editingIndex,
    addItem,
    editItem,
    removeItem,
    clearItems,
    saveQuote,
    openQuote,
    deleteQuote,
    printQuote,
    copySummary,
    importBackup,
    exportBackup,
    exportCsv,
    resetSettings,
  };
}
