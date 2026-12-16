export const STORAGE_KEY = "3dprice.v2";
export const OLD_STORAGE_KEY = "3dprice.v1";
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
