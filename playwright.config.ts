import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  use: {
    baseURL: "http://localhost:4317",
    channel: process.platform === "win32" ? "chrome" : undefined,
  },
  webServer: {
    command: "pnpm exec serve out -l 4317",
    url: "http://localhost:4317",
    timeout: 60000,
  },
});
