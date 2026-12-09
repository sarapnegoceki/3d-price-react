export const STORAGE_KEY = "3dprice.v2";
export const OLD_STORAGE_KEY = "3dprice.v1";
export const inputFields = [
  "grams",
  "hours",
  "waste",
  "quantity",
  "finishing",
  "laborMinutes",
  "packaging",
  "extra",
];
export const initialDraft = () => ({
  pieceName: "",
  channel: "direct",
  grams: "45",
  hours: "03:30",
  waste: "0",
  quantity: "1",
  finishing: "0",
  laborMinutes: "0",
  packaging: "0",
  extra: "0",
  clientName: "",
  clientContact: "",
  quoteDiscount: "0",
  deliveryDays: "7",
  quoteNotes: "",
});
export const defaults = () => ({
  filaments: [{ id: "pla", name: "PLA padrão", price: 90 }],
  printers: [{ id: "a1mini", name: "Bambu Lab A1 mini", watts: 100 }],
  electricity: 0.95,
  wear: 0.5,
  laborRate: 20,
  markup: 100,
  mlRate: 12,
  mlFixed: 0,
  shopeeExtra: 0,
  shopeeFixedExtra: 0,
  companyName: "Meu Estúdio 3D",
  companyPhone: "",
  companyContact: "",
  quoteValidity: 7,
  companyLogo: "",
  quotes: [],
});
export const positive = (value) => Math.max(0, Number(value) || 0);
const currency = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});
export const money = (value) =>
  currency.format(Number.isFinite(value) ? value : 0);
export const validDuration = (raw) => /^\d{1,4}:[0-5]\d$/.test(String(raw));
export function parseDuration(raw) {
  const parts = String(raw).split(":");
  if (parts.length !== 2) return 0;
  const [hours, minutes] = parts.map(Number);
  return Number.isFinite(hours) &&
    Number.isFinite(minutes) &&
    hours >= 0 &&
    minutes >= 0 &&
    minutes < 60
    ? hours + minutes / 60
    : 0;
}
export function formatDuration(raw) {
  const digits = String(raw).replace(/\D/g, "").slice(0, 6);
  return digits.length <= 2
    ? digits
    : `${digits.slice(0, -2)}:${digits.slice(-2)}`;
}
export function shopeeFees(unit, settings) {
  let rate, flat;
  if (unit < 9) {
    rate = 0.2;
    flat = unit * 0.5;
  } else if (unit < 80) {
    rate = 0.2;
    flat = 4.5;
  } else if (unit < 100) {
    rate = 0.14;
    flat = 16;
  } else if (unit < 200) {
    rate = 0.14;
    flat = 20;
  } else {
    rate = 0.14;
    flat = 26;
  }
  return {
    rate: rate + positive(settings.shopeeExtra) / 100,
    flat: flat + positive(settings.shopeeFixedExtra),
  };
}
export function feesFor(sale, qty, channel, settings) {
  if (channel === "direct") return 0;
  if (channel === "ml")
    return (
      sale * Math.min(0.95, positive(settings.mlRate) / 100) +
      qty * positive(settings.mlFixed)
    );
  const fees = shopeeFees(sale / qty, settings);
  return sale * fees.rate + qty * fees.flat;
}
export function resolveSale(target, qty, channel, settings) {
  if (channel === "direct") return target;
  if (channel === "ml")
    return (
      (target + qty * positive(settings.mlFixed)) /
      (1 - Math.min(0.95, positive(settings.mlRate) / 100))
    );
  // Preserve the v5.1 bracket solver, including its discontinuous fixed fees.
  const edges = [0, 9, 80, 100, 200, 500, Infinity];
  const candidates = [];
  for (let index = 0; index < edges.length - 1; index++) {
    const lo = edges[index],
      hi = edges[index + 1];
    const fees = shopeeFees(lo + 0.01, settings);
    const denominator =
      index === 0
        ? 1 - 0.2 - positive(settings.shopeeExtra) / 100 - 0.5
        : 1 - fees.rate;
    if (denominator <= 0) continue;
    let candidate =
      (target +
        qty * (index === 0 ? positive(settings.shopeeFixedExtra) : fees.flat)) /
      denominator;
    if (Number.isFinite(candidate) && candidate / qty <= hi + 1e-8) {
      candidate = Math.max(candidate, lo * qty);
      if (candidate / qty < hi - 1e-8) candidates.push(candidate);
    }
  }
  return candidates.length ? Math.min(...candidates) : NaN;
}
export function calculate(draft, settings, selection) {
  const fil = settings.filaments.find((f) => f.id === selection.filament) || {
    name: "Sem filamento",
    price: 0,
  };
  const pr = settings.printers.find((p) => p.id === selection.printer) || {
    name: "Sem impressora",
    watts: 0,
  };
  const qty = Math.max(1, Math.floor(positive(draft.quantity)));
  const hours = parseDuration(draft.hours);
  const breakdown = {
    Filamento:
      (((positive(draft.grams) + positive(draft.waste)) * fil.price) / 1000) *
      qty,
    Energia: ((hours * pr.watts) / 1000) * settings.electricity * qty,
    "Desgaste da máquina":
      hours * (Number.isFinite(pr.wear) ? pr.wear : settings.wear) * qty,
    "Materiais de acabamento": positive(draft.finishing) * qty,
    "Mão de obra":
      (positive(draft.laborMinutes) / 60) * settings.laborRate * qty,
    Embalagem: positive(draft.packaging) * qty,
    "Outras despesas": positive(draft.extra) * qty,
  };
  const cost = Object.values(breakdown).reduce((sum, value) => sum + value, 0);
  const markup = positive(settings.markup);
  const sale = resolveSale(
    cost * (1 + markup / 100),
    qty,
    draft.channel,
    settings,
  );
  const fees = Number.isFinite(sale)
    ? feesFor(sale, qty, draft.channel, settings)
    : NaN;
  return {
    fil,
    pr,
    qty,
    breakdown,
    cost,
    sale,
    profit: sale - cost - fees,
    markup,
    fees,
    channel: draft.channel,
    unit: sale / qty,
  };
}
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
export const validLogo = (value) =>
  typeof value === "string" &&
  /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=\s]+$/.test(value);

// Same storage keys and backup shape as v5.1. Invalid imports never replace saved data.
export function validateBackup(data) {
  const isRecord = (value) =>
    value && typeof value === "object" && !Array.isArray(value);
  const finite = (value) =>
    value !== null &&
    value !== "" &&
    Number.isFinite(Number(value)) &&
    Number(value) >= 0;
  if (
    !isRecord(data) ||
    !Array.isArray(data.filaments) ||
    !data.filaments.length ||
    !Array.isArray(data.printers) ||
    !data.printers.length ||
    !Array.isArray(data.quotes)
  )
    throw new Error("Arquivo inválido");
  if (
    data.filaments.some(
      (f) =>
        !isRecord(f) ||
        typeof f.id !== "string" ||
        typeof f.name !== "string" ||
        !finite(f.price),
    ) ||
    data.printers.some(
      (p) =>
        !isRecord(p) ||
        typeof p.id !== "string" ||
        typeof p.name !== "string" ||
        !finite(p.watts) ||
        (p.wear != null && !finite(p.wear)),
    )
  )
    throw new Error("Cadastros inválidos");
  if (
    data.quotes.some(
      (q) =>
        !isRecord(q) ||
        typeof q.id !== "string" ||
        typeof q.name !== "string" ||
        !finite(q.cost) ||
        !finite(q.sale) ||
        !finite(q.qty) ||
        (q.items !== undefined &&
          (!Array.isArray(q.items) ||
            q.items.some(
              (i) =>
                !isRecord(i) ||
                typeof i.name !== "string" ||
                !["qty", "unit", "sale", "cost", "fees"].every((k) =>
                  finite(i[k]),
                ),
            ))),
    )
  )
    throw new Error("Orçamentos inválidos");
  const result = { ...defaults(), ...data };
  for (const key of [
    "electricity",
    "wear",
    "laborRate",
    "markup",
    "mlRate",
    "mlFixed",
    "shopeeExtra",
    "shopeeFixedExtra",
    "quoteValidity",
  ]) {
    if (!finite(result[key])) throw new Error("Configuração inválida");
    result[key] = Number(result[key]);
  }
  for (const key of ["companyName", "companyPhone", "companyContact"]) {
    if (typeof result[key] !== "string") throw new Error("Identidade inválida");
  }
  if (result.companyLogo && !validLogo(result.companyLogo))
    throw new Error("Logo inválida");
  result.filaments = result.filaments.map((f) => ({
    ...f,
    price: Number(f.price),
  }));
  result.printers = result.printers.map((p) => ({
    ...p,
    watts: Number(p.watts),
    ...(p.wear != null ? { wear: Number(p.wear) } : {}),
  }));
  return result;
}
export function readSettings(storage) {
  try {
    const value =
      storage.getItem(STORAGE_KEY) || storage.getItem(OLD_STORAGE_KEY);
    return value ? validateBackup(JSON.parse(value)) : defaults();
  } catch {
    return defaults();
  }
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
