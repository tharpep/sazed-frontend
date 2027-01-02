import path from "path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const isGeistLatin = (face: string) => face.includes("Geist Variable") && /U\+(0{1,4}-0*FF|\?\?)/i.test(face);

export default defineConfig({
  root: path.resolve(__dirname, "src/pc"),
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "one-font",
      enforce: "post",
      generateBundle(_, bundle) {
        for (const file of Object.values(bundle)) {
          if (file.type !== "asset" || !file.fileName.endsWith(".css")) continue;
          let kept = 0;
          file.source = String(file.source).replace(/@font-face\s*\{[^}]*\}/g, (face) => (isGeistLatin(face) && ++kept ? face : ""));
          if (kept !== 1) this.error(`bar.css must hold exactly one Geist Latin face, found ${kept}`);
        }
      },
    },
  ],
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
  build: {
    target: "es2022",
    outDir: path.resolve(__dirname, "dist-pc"),
    emptyOutDir: true,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    modulePreload: false,
    rollupOptions: {
      input: path.resolve(__dirname, "src/pc/bar.html"),
      output: { entryFileNames: "bar.js", assetFileNames: "bar[extname]" },
    },
  },
});
