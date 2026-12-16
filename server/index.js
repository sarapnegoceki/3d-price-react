import { existsSync } from "node:fs";
import { loadConfig } from "./config.js";
import { createGoogleAuth } from "./auth/google.js";
import { createApp } from "./app.js";

async function start() {
  let config;
  try {
    config = loadConfig();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    return;
  }
  let storage;
  try {
    if (config.production && !existsSync("dist/index.html"))
      throw new Error("BUILD_REQUIRED");
    storage = config.databaseUrl
      ? await (
          await import("./postgres-storage.js")
        ).createPostgresStorage({
          connectionString: config.databaseUrl,
        })
      : (await import("./storage.js")).createStorage(config.databasePath);
  } catch {
    console.error(
      "Não foi possível iniciar o armazenamento ou carregar o build. Confira a configuração e a conexão com o banco.",
    );
    process.exitCode = 1;
    return;
  }
  const app = createApp({ config, storage, google: createGoogleAuth(config) });
  const server = app.listen(config.port, config.host, () => {
    console.log("Backend Node.js iniciado.");
    console.log(
      config.databaseUrl
        ? "Armazenamento PostgreSQL conectado."
        : "Armazenamento SQLite local.",
    );
    if (!config.googleEnabled)
      console.log("Login Google desativado: preencha as credenciais no .env.");
    if (config.ephemeralSecret)
      console.log(
        "Sessões de desenvolvimento expiram ao reiniciar. Defina SESSION_SECRET no .env para preservá-las.",
      );
  });
  server.on("error", async (error) => {
    console.error(
      "Não foi possível iniciar o backend (" +
        (error.code || "erro interno") +
        ").",
    );
    await storage.close();
    process.exitCode = 1;
  });
  let closing = false;
  for (const signal of ["SIGINT", "SIGTERM"])
    process.once(signal, () => {
      if (closing) return;
      closing = true;
      const timeout = setTimeout(() => process.exit(1), 25000);
      timeout.unref();
      server.close(async () => {
        try {
          await storage.close();
          clearTimeout(timeout);
          process.exitCode = 0;
        } catch {
          console.error("Não foi possível encerrar a conexão com o banco.");
          process.exitCode = 1;
        }
      });
    });
}

await start();
