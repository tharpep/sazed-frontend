import path from "path";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// @ts-expect-error process is a nodejs global
const host = process.env.TAURI_DEV_HOST;

// `pnpm dev:homelab` (mode "homelab", .env.homelab) points the app at relative /api and /gw;
// these proxy them to the live console on the tailnet, server-side, so the browser stays
// same-origin (the console's Caddy rejects cross-site browser requests) and holds no keys.
// The console URL comes from SAZED_LAB_URL (.env.local or the shell); it has no default.
function labProxy(mode: string) {
  // @ts-expect-error process is a nodejs global
  const target = loadEnv(mode, process.cwd(), "").SAZED_LAB_URL;
  if (!target) {
    if (mode === "homelab") throw new Error("SAZED_LAB_URL is not set (see .env.example)");
    return undefined;
  }
  return {
    "/api": { target, changeOrigin: true },
    "/gw": { target, changeOrigin: true },
  };
}

// https://vite.dev/config/
export default defineConfig(async ({ mode }) => ({
  root: ".",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent Vite from obscuring rust errors
  clearScreen: false,
  // 2. fixed port for dev (Tauri devUrl must match when using tauri dev)
  server: {
    port: 3000,
    strictPort: true,
    host: host || false,
    hmr: host
      ? {
          protocol: "ws",
          host,
          port: 3001,
        }
      : undefined,
    watch: {
      // 3. tell Vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
    proxy: labProxy(mode),
  },
}));
