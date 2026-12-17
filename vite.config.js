import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const url = new URL(
    env.APP_URL ||
      env.RENDER_EXTERNAL_URL ||
      "http://localhost:5173/3d-price-react/",
  );
  const base = url.pathname.endsWith("/") ? url.pathname : `${url.pathname}/`;
  return {
    base,
    plugins: [react(), tailwindcss()],
    server: {
      host: "localhost",
      port: Number(url.port || 5173),
      strictPort: true,
      proxy: { "/api": { target: `http://127.0.0.1:${env.PORT || 3001}` } },
    },
    build: { target: "es2022" },
  };
});
