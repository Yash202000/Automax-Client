/* global __dirname */
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  return {
    // Production builds strip console.log/info/debug and debugger statements;
    // console.warn/error are kept. `npm run dev` is untouched.
    esbuild:
      mode === "production"
        ? {
            pure: ["console.log", "console.info", "console.debug"],
            drop: ["debugger" as const],
          }
        : {},
    // In production, replaced at container start by docker-entrypoint.sh
    base: process.env.VITE_BASE_PATH || "/",
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    define: {
      global: {},
    },
  };
});
