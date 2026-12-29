import { offlinePlugin } from "./offline-build.js";
import { readFileSync } from "node:fs";

// Only bundle the word counts needed to validate the selected script.
const { chapters } = JSON.parse(readFileSync(new URL("./public/quran.json", import.meta.url)));

export default {
  base: "/Tilavet/",
  define: { __VERSE_LENGTHS__: JSON.stringify(chapters.map(c => c.map(v => v.length))) },
  build: { target: "es2022" },
  resolve: { alias: { "onnxruntime-web/all": "onnxruntime-web/wasm" } },
  plugins: [offlinePlugin()],
};
