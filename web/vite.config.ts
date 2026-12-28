import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// A KaTeX minden betűt három formátumban hivatkozik; az egyfájlos kimenetbe elég a woff2.
const katexWoff2Only: Plugin = {
  name: "katex-woff2-only",
  enforce: "pre",
  transform(code, id) {
    if (!/katex(\.min)?\.css/.test(id)) return;
    return { code: code.replace(/,\s*url\([^)]*\.(woff|ttf)\)\s*format\("[^"]*"\)/g, ""), map: null };
  },
};

export default defineConfig({
  base: "./",
  plugins: [katexWoff2Only, react(), tailwind(), viteSingleFile()],
  json: { stringify: true },
  build: { chunkSizeWarningLimit: 9000, target: "es2024" },
});
