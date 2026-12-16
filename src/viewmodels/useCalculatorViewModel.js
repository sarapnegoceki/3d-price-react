import { useMemo, useRef, useState } from "react";
import { createQuoteItem, quoteClientData } from "../models/quoteModel.js";
import {
  calculate,
  formatDuration,
  initialDraft,
  inputFields,
  positive,
  validDuration,
} from "../../shared/calculator.js";
import {
  catalogPower,
  createCatalogPrinter,
  findCatalogPrinter,
} from "../models/printerCatalog.js";

export default function useCalculatorViewModel({
  settings,
  setSettings,
  notify,
}) {
  const [draft, setDraft] = useState(initialDraft);
  const [selection, setSelection] = useState(() => ({
    filament: settings.filaments[0].id,
    printer: settings.printers[0].id,
  }));
  const nameRef = useRef();
  const hoursRef = useRef();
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
    return createQuoteItem({ draft, result, selection: selected });
  }
  function clientData() {
    return quoteClientData(draft);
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
  function selectPreset(kind, id) {
    setSelection((previous) => ({ ...previous, [kind]: id }));
  }
  return {
    draft,
    setDraft,
    result,
    nameRef,
    fieldProps,
    presetProps,
    checkQuote,
    currentItem,
    clientData,
    loadItem,
    selectPreset,
    setPrinterPowerVariant,
    restorePrinterPower,
  };
}
