import { pathToFileURL } from "node:url";

export async function deployRender({
  hookUrl,
  appUrl,
  commit,
  fetcher = fetch,
  wait = (duration) => new Promise((resolve) => setTimeout(resolve, duration)),
  maxChecks = 60,
  intervalMs = 10000,
}) {
  if (!hookUrl || !appUrl)
    throw new Error(
      "Configure RENDER_DEPLOY_HOOK_URL nos secrets e RENDER_APP_URL nas variables do GitHub.",
    );
  if (!/^[a-f0-9]{40}$/.test(commit || ""))
    throw new Error("O commit a publicar deve ser um SHA completo.");
  let hook, application;
  try {
    hook = new URL(hookUrl);
    application = new URL(appUrl);
  } catch {
    throw new Error("A configuração das URLs de deploy está inválida.");
  }
  if (
    hook.origin !== "https://api.render.com" ||
    !/^\/deploy\/srv-[a-z0-9-]+\/?$/.test(hook.pathname) ||
    !hook.searchParams.get("key") ||
    hook.username ||
    hook.password ||
    hook.hash
  )
    throw new Error(
      "O deploy hook deve ser a URL HTTPS fornecida pelo Render.",
    );
  if (
    application.protocol !== "https:" ||
    application.username ||
    application.password ||
    application.search ||
    application.hash
  )
    throw new Error(
      "RENDER_APP_URL deve ser o endereço público HTTPS da aplicação.",
    );
  hook.searchParams.set("ref", commit);
  let triggered;
  try {
    triggered = await fetcher(hook, {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(30000),
    });
  } catch {
    throw new Error("Não foi possível solicitar o deploy no Render.");
  }
  if (!triggered.ok)
    throw new Error(
      "O Render recusou o deploy (HTTP " + triggered.status + ").",
    );
  const healthUrl = new URL("/api/health", application);
  for (let attempt = 0; attempt < maxChecks; attempt++) {
    try {
      const response = await fetcher(healthUrl, {
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      });
      if (response.ok) {
        const health = await response.json();
        if (health.status === "ok" && health.commit === commit)
          return { url: application.href, commit };
      }
    } catch {
      // The previous release may still be serving while Render starts the new one.
    }
    if (attempt < maxChecks - 1) await wait(intervalMs);
  }
  throw new Error(
    "O Render recebeu o deploy, mas o novo commit não ficou saudável dentro do prazo. Confira os logs do serviço.",
  );
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  try {
    const result = await deployRender({
      hookUrl: process.env.RENDER_DEPLOY_HOOK_URL,
      appUrl: process.env.RENDER_APP_URL,
      commit: process.env.GITHUB_SHA,
    });
    console.log(
      "Deploy concluído: " +
        result.url +
        " (" +
        result.commit.slice(0, 7) +
        ").",
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
