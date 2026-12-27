import fs from "node:fs";
import path from "node:path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// Auto-register local "Alinur Nakkhatra" font only when the file exists in public/fonts/
// Prevents SPA fallback from serving index.html as a font (OTS parsing error: 1008821359).
function optionalAlinurFontPlugin() {
  return {
    name: "optional-alinur-font",
    transformIndexHtml() {
      const fontsDir = path.resolve(process.cwd(), "public/fonts");
      const sources = [];
      if (fs.existsSync(path.join(fontsDir, "AlinurNakkhatra.woff2"))) {
        sources.push('url("/fonts/AlinurNakkhatra.woff2") format("woff2")');
      }
      if (fs.existsSync(path.join(fontsDir, "AlinurNakkhatra.ttf"))) {
        sources.push('url("/fonts/AlinurNakkhatra.ttf") format("truetype")');
      }
      if (sources.length === 0) return [];
      const css = `@font-face{font-family:"Alinur Nakkhatra";src:${sources.join(",")};font-weight:400 800;font-style:normal;font-display:swap;}`;
      return [{ tag: "style", attrs: { "data-optional-font": "alinur-nakkhatra" }, children: css, injectTo: "head" }];
    },
  };
}

// ShareBondhon Mart Vite config — proxy target loaded dynamically from .env
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiOrigin = env.VITE_API_ORIGIN || "http://127.0.0.1:8000";
  return {
    plugins: [react(), optionalAlinurFontPlugin()],
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            "react-vendor": ["react", "react-dom"],
            "icons-vendor": ["lucide-react"],
          },
        },
      },
    },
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
