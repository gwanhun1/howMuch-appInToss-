import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import aitDevtools from "@apps-in-toss/devtools/unplugin";
import { fileURLToPath, URL } from "node:url";

// https://vite.dev/config/
export default defineConfig({
  plugins: [aitDevtools.vite(), react()],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  // Tesseract loads the language by its fixed filename from langPath.
  build: {
    rollupOptions: {
      output: {
        assetFileNames: (asset) => asset.name === "kor.traineddata.gz"
          ? "assets/ocr-[hash]/[name][extname]"
          : "assets/[name]-[hash][extname]",
      },
    },
  },
  appType: "spa", // 모든 경로를 index.html로 fallback (SPA 라우팅 지원)
});
