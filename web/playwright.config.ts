import { defineConfig } from "@playwright/test";
import { BASE_URL, E2E_DATABASE_URL, PORT } from "./e2e/env";

// the spec seeds through the app's own db client, so it must point at the e2e database too
process.env.DATABASE_URL = E2E_DATABASE_URL;
process.env.BETTER_AUTH_URL = BASE_URL;
process.env.BETTER_AUTH_SECRET ||= "e2e-only-secret-not-for-production-0123456789";

export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  workers: 1,
  reporter: "list",
  use: { baseURL: BASE_URL, channel: "chrome" },
  webServer: {
    command: `pnpm exec tsx e2e/prepare-db.ts && exec node_modules/.bin/next dev -p ${PORT}`,
    url: BASE_URL,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      DATABASE_URL: E2E_DATABASE_URL,
      BETTER_AUTH_URL: BASE_URL,
      BETTER_AUTH_SECRET: process.env.BETTER_AUTH_SECRET,
      RESEND_API_KEY: "",
    },
  },
});
