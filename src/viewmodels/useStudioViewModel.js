import { useEffect, useState } from "react";
import { money } from "../../shared/calculator.js";
import { totals } from "../../shared/quotes.js";
import useCalculatorViewModel from "./useCalculatorViewModel.js";
import useQuotesViewModel from "./useQuotesViewModel.js";
import useSettingsViewModel from "./useSettingsViewModel.js";
import createPrinterPickerViewModel from "./createPrinterPickerViewModel.js";
import useToastViewModel from "./useToastViewModel.js";

// Keep feature ViewModels mounted during navigation; App keys them by account.
export default function useStudioViewModel(workspace) {
  const { settings, setSettings } = workspace;
  const canSave = Boolean(workspace.ownerId && workspace.loaded);
  const [page, setPage] = useState("calculator");
  const { toast, notify } = useToastViewModel();
  const calculation = useCalculatorViewModel({ settings, setSettings, notify });
  function requireAccount() {
    if (canSave) return true;
    notify("Entre com Google para guardar seus dados na conta.");
    return false;
  }
  function navigate(nextPage) {
    if (nextPage === "history" && !requireAccount()) return;
    setPage(nextPage);
  }
  const quotes = useQuotesViewModel({
    calculator: calculation,
    settings,
    setSettings,
    requireAccount,
    notify,
    onOpen: () => setPage("calculator"),
  });
  const preferences = useSettingsViewModel({
    settings,
    setSettings,
    canSave,
    requireAccount,
    notify,
    selectPreset: calculation.selectPreset,
    onBack: () => navigate("calculator"),
  });
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [page]);
  return {
    canSave,
    page,
    setPage: navigate,
    toast,
    calculator: {
      canSave,
      filaments: settings.filaments,
      draft: calculation.draft,
      result: calculation.result,
      fieldProps: calculation.fieldProps,
      presetProps: calculation.presetProps,
      setPrinterPowerVariant: calculation.setPrinterPowerVariant,
      restorePrinterPower: calculation.restorePrinterPower,
      printerPicker: createPrinterPickerViewModel({
        calculator: calculation,
        settings,
        canSave,
      }),
      formatMoney: money,
      breakdownEntries: Object.entries(calculation.result.breakdown),
      quoteItemsTotal: totals(quotes.quoteItems).sale,
      quoteItems: quotes.quoteItems,
      editingIndex: quotes.editingIndex,
      addItem: quotes.addItem,
      editItem: quotes.editItem,
      removeItem: quotes.removeItem,
      clearItems: quotes.clearItems,
      saveQuote: quotes.saveQuote,
      printQuote: quotes.printQuote,
      copySummary: quotes.copySummary,
    },
    quotes,
    settings: preferences,
    history: {
      canSave,
      quotes: settings.quotes,
      formatMoney: money,
      openQuote: quotes.openQuote,
      deleteQuote: quotes.deleteQuote,
      exportCsv: quotes.exportCsv,
    },
  };
}
