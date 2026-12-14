import { loadConfig } from "./config.js";

try {
  const config = loadConfig();
  console.log(`Aplicação: ${config.appUrl}`);
  console.log(`Callback Google: ${config.callbackUrl}`);
  console.log(
    `Credenciais Google: ${config.googleEnabled ? "preenchidas" : "ausentes"}`,
  );
  console.log(
    `Segredo de sessão: ${config.ephemeralSecret ? "temporário" : "configurado"}`,
  );
  const health = await fetch(`http://127.0.0.1:${config.port}/api/health`, {
    signal: AbortSignal.timeout(5000),
  });
  if (!health.ok || (await health.json()).status !== "ok")
    throw new Error("O backend não está respondendo corretamente.");
  console.log("Backend Node.js: OK");
  const response = await fetch(new URL("/api/auth/session", config.appUrl), {
    signal: AbortSignal.timeout(5000),
  });
  if (
    !response.ok ||
    !response.headers.get("content-type")?.includes("application/json")
  ) {
    throw new Error(
      "O frontend não está encaminhando as requisições para a API. Confira o endereço e a porta.",
    );
  }
  const session = await response.json();
  if (!session.googleEnabled)
    throw new Error(
      "O backend não carregou as credenciais Google. Reinicie npm run dev.",
    );
  console.log("Frontend e login Google: habilitados");
  const workspace = await fetch(new URL("/api/workspace", config.appUrl), {
    signal: AbortSignal.timeout(5000),
  });
  if (workspace.status !== 401)
    throw new Error(
      "A rota de armazenamento não está disponível com a proteção esperada.",
    );
  console.log("Armazenamento por conta: protegido por autenticação");
  console.log(
    "Pronto para entrar com Google e testar seus dados na interface.",
  );
} catch (error) {
  console.error(
    error.message === "fetch failed"
      ? "Não foi possível conectar. Inicie npm run dev e tente novamente."
      : error.message,
  );
  process.exitCode = 1;
}
