import { inputFields, positive } from "../../shared/calculator.js";
import { discounted } from "../../shared/quotes.js";

export function createQuoteItem({ draft, result, selection }) {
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
    filamentId: selection.filament,
    printerId: selection.printer,
  };
}

export function quoteClientData(draft) {
  return {
    clientName: draft.clientName.trim(),
    clientContact: draft.clientContact.trim(),
    discount: positive(draft.quoteDiscount),
    deliveryDays: Math.floor(positive(draft.deliveryDays)),
    notes: draft.quoteNotes.trim(),
  };
}

export function createQuoteRecord({ items, draft, markup, id, date }) {
  const amounts = discounted(items, draft.quoteDiscount);
  return {
    id,
    name:
      items.length === 1
        ? items[0].name
        : "Orçamento com " + items.length + " peças diferentes",
    date,
    qty: amounts.qty,
    filament: items.length === 1 ? items[0].filament : "Diversos",
    printer: items.length === 1 ? items[0].printer : "Diversas",
    cost: amounts.cost,
    sale: amounts.finalSale,
    profit: amounts.profit - amounts.discount,
    markup,
    fees: amounts.fees,
    channel: items.length === 1 ? items[0].channel : "Misto",
    items,
    ...quoteClientData(draft),
  };
}
