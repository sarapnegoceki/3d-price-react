import { randomBytes } from "node:crypto";

function integer(value, fallback, name, max) {
  const number = Number(value ?? fallback);
  if (!Number.isInteger(number) || number < 0 || number > max) {
    throw new Error(`${name} inválido.`);
  }
  return number;
}

export function loadConfig(env = process.env) {
  const production = env.NODE_ENV === "production";
  if (production && !env.APP_URL)
    throw new Error("Defina APP_URL em produção.");
  const url = new URL(env.APP_URL || "http://localhost:5173/3d-price-react/");
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    (url.protocol !== "https:" &&
      !(url.protocol === "http:" && local && !production)) ||
    url.pathname.startsWith("/api") ||
    !/^\/[a-zA-Z0-9/_-]*$/.test(url.pathname)
  )
    throw new Error(
      "APP_URL deve ser uma URL HTTPS válida (HTTP apenas no localhost em desenvolvimento).",
    );
  if (!url.pathname.endsWith("/")) url.pathname += "/";
  const clientId = env.GOOGLE_CLIENT_ID?.trim() || "";
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim() || "";
  if (Boolean(clientId) !== Boolean(clientSecret)) {
    throw new Error("Preencha GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET juntos.");
  }
  if (production && (!clientId || !clientSecret)) {
    throw new Error(
      "Configure as credenciais Google antes de iniciar em produção.",
    );
  }
  const secret = env.SESSION_SECRET || randomBytes(48).toString("base64url");
  if ((production && !env.SESSION_SECRET) || Buffer.byteLength(secret) < 32) {
    throw new Error("SESSION_SECRET deve conter ao menos 32 bytes aleatórios.");
  }
  return {
    production,
    appUrl: url.href,
    origin: url.origin,
    basePath: url.pathname,
    callbackUrl: new URL("/api/auth/google/callback", url).href,
    port: integer(env.PORT, 3001, "PORT", 65535),
    host: env.SERVER_HOST || (production ? "0.0.0.0" : "127.0.0.1"),
    trustProxy: integer(env.TRUST_PROXY_HOPS, 0, "TRUST_PROXY_HOPS", 5),
    clientId,
    clientSecret,
    googleEnabled: Boolean(clientId && clientSecret),
    secret,
    ephemeralSecret: !env.SESSION_SECRET,
    databasePath: env.DATABASE_PATH || ".data/3d-price.sqlite",
    sessionMaxAge: 7 * 24 * 60 * 60 * 1000,
    oauthMaxAge: 10 * 60 * 1000,
  };
}
