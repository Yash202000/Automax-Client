/* global __dirname */
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "path";

/**
 * Unit tests (CS-11). Kept apart from vite.config.ts so the build config stays
 * about building: the only thing the two must agree on is the `@` alias, which
 * is repeated here rather than imported, because vite.config.ts exports a
 * function and pulling it in would also drag in the chunking rules.
 *
 * End-to-end tests are Playwright's (`npm run test:e2e`) and live in e2e/;
 * `include` below keeps the two runners from picking up each other's files.
 */
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    // Components, hooks and anything touching localStorage need a DOM.
    environment: "jsdom",
    // No need to import describe/it/expect in every file.
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
    // Playwright owns e2e/; dist and node_modules hold build output only.
    exclude: ["node_modules/**", "dist/**", "e2e/**"],
    // A test that hangs should fail the run rather than stall CI.
    testTimeout: 10_000,
  },
});
