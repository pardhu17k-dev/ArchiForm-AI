import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { mkdirSync, copyFileSync } from "node:fs";
mkdirSync("public/ocr", { recursive: true });
for (let p of [
  "tesseract.js/dist/worker.min.js",
  "tesseract.js-core/tesseract-core-lstm.wasm.js",
  "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
])
  copyFileSync("node_modules/" + p, "public/ocr/" + p.split("/").pop());
export default defineConfig({
  plugins: [react(), tailwind()],
  worker: { format: "es" },
  build: { target: "es2022" },
  optimizeDeps: { include: ["@techstark/opencv-js"] },
});
