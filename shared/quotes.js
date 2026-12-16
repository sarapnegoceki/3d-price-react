import { positive } from "./calculator.js";

export const totals = (items) =>
  items.reduce(
    (total, item) => ({
      sale: total.sale + item.sale,
      cost: total.cost + item.cost,
      profit: total.profit + item.profit,
      fees: total.fees + item.fees,
      qty: total.qty + item.qty,
    }),
    { sale: 0, cost: 0, profit: 0, fees: 0, qty: 0 },
  );
export function discounted(items, rawDiscount) {
  const result = totals(items);
  const discount = Math.min(result.sale, positive(rawDiscount));
  return {
    ...result,
    discount,
    finalSale: Math.max(0, result.sale - discount),
  };
}
export function csvFor(quotes) {
  const rows = [
    [
      "Nome",
      "Data",
      "Quantidade",
      "Filamento",
      "Impressora",
      "Custo total",
      "Preco de venda",
      "Lucro bruto",
      "Markup (%)",
    ],
    ...quotes.map((q) => [
      q.name,
      q.date,
      q.qty,
      q.filament,
      q.printer,
      q.cost,
      q.sale,
      q.profit,
      q.markup,
    ]),
  ];
  return (
    "\uFEFF" +
    rows
      .map((row) =>
        row
          .map((v) => '"' + String(v ?? "").replaceAll('"', '""') + '"')
          .join(";"),
      )
      .join("\r\n")
  );
}
