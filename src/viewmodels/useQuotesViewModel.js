import { useState } from "react";
import { createQuoteRecord } from "../models/quoteModel.js";
import { money } from "../../shared/calculator.js";
import { csvFor, discounted } from "../../shared/quotes.js";
import { download, copyText } from "../services/browserService.js";
import { openQuoteDocument } from "../services/quoteExportService.js";

export default function useQuotesViewModel({
  calculator,
  settings,
  setSettings,
  requireAccount,
  notify,
  onOpen,
}) {
  const {
    draft,
    setDraft,
    result,
    nameRef,
    checkQuote,
    currentItem,
    clientData,
    loadItem,
  } = calculator;
  const [quoteItems, setQuoteItems] = useState([]);
  const [editingIndex, setEditingIndex] = useState(-1);
  const [currentQuoteId, setCurrentQuoteId] = useState("");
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
    const quote = createQuoteRecord({
      id,
      items,
      draft,
      markup: settings.markup,
      date: new Date().toLocaleString("pt-BR"),
    });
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
    onOpen();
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
    try {
      const opened = await openQuoteDocument({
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
      if (opened)
        notify("Orçamento aberto. Selecione “Salvar como PDF” ao imprimir.");
    } catch (error) {
      notify(
        error.message === "POPUP_BLOCKED"
          ? "Permita pop-ups para abrir o orçamento em PDF."
          : "Não foi possível abrir o orçamento. Tente novamente.",
      );
    }
  }
  async function copySummary() {
    const summary = `ORÇAMENTO 3D PRICE\nPeça: ${draft.pieceName.trim() || "Peça sem nome"}\nQuantidade: ${result.qty}\nFilamento: ${result.fil.name}\nImpressora: ${result.pr.name}\nCusto total: ${money(result.cost)}\nPreço sugerido total: ${money(result.sale)}\nPreço por peça: ${money(result.unit)}\nLucro bruto estimado: ${money(result.profit)}\nCanal: ${result.channel}\nTaxas: ${money(result.fees)}\nMarkup sobre custo: ${result.markup}%`;
    const copied = await copyText(summary);
    notify(copied ? "Resumo copiado!" : "O navegador não permitiu copiar.");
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
  return {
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
    exportCsv,
  };
}
