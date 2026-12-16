import { loadConfig } from "./config.js";
import { createStorage } from "./storage.js";
import { createGoogleAuth } from "./auth/google.js";
import { createApp } from "./app.js";

const config = loadConfig();
const storage = createStorage(config.databasePath);
const app = createApp({ config, storage, google: createGoogleAuth(config) });
const server = app.listen(config.port, config.host, () => {
  console.log(`Backend Node.js em http://${config.host}:${config.port}`);
  if (!config.googleEnabled)
    console.log("Login Google desativado: preencha as credenciais no .env.");
  if (config.ephemeralSecret)
    console.log(
      "Sessões de desenvolvimento expiram ao reiniciar. Defina SESSION_SECRET no .env para preservá-las.",
    );
});
server.on("error", (error) => {
  console.error(
    `Não foi possível iniciar o backend (${error.code || "erro interno"}).`,
  );
  storage.close();
  process.exitCode = 1;
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => {
    server.close(() => {
      storage.close();
      process.exit(0);
    });
  });
