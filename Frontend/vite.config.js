import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// ShareBondhon Mart Vite config — proxy target loaded dynamically from .env
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiOrigin = env.VITE_API_ORIGIN || "http://127.0.0.1:8000";
  return {
    plugins: [react()],
    server: {
      port: 3000,
      open: false,
      proxy: {
        "/api": {
          target: apiOrigin,
          changeOrigin: true,
        },
        "/media": {
          target: apiOrigin,
          changeOrigin: true,
        },
      },
    },
  };
});
