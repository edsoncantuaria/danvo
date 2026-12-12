import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  workers: 1,
  use: { baseURL: "http://127.0.0.1:8893" },
  webServer: {
    command: "npm run build && rm -f /tmp/kevlo-e2e.db && PORT=8893 KEVLO_DB=/tmp/kevlo-e2e.db npx tsx server/index.ts",
    url: "http://127.0.0.1:8893/api/health",
    timeout: 180_000,
    reuseExistingServer: false,
  },
});
