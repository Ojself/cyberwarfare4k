import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
  test: {
    environment: "node",
    exclude: ["e2e/**", "node_modules/**"],
    fileParallelism: false,
    setupFiles: ["test/setup-db.ts"],
  },
});
