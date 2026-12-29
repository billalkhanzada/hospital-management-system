import { defineConfig, devices } from "@playwright/test";

const channel = process.env.PLAYWRIGHT_CHANNEL ?? "chrome";

// Tests need the API, the frontend and demo data already running. See docs/development-guide.md.
export default defineConfig({
  testDir: "./tests", outputDir: "./test-results", fullyParallel: false, workers: 5, retries: 0, timeout: 45_000, expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3100", channel, trace: "retain-on-failure", screenshot: "only-on-failure", locale: "en-US", timezoneId: "America/New_York" },
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    { name: "desktop", testMatch: /.*\.spec\.ts/, use: { ...devices["Desktop Chrome"], channel, viewport: { width: 1440, height: 900 } }, dependencies: ["setup"] },
    { name: "mobile", testMatch: /.*\.spec\.ts/, use: { ...devices["Pixel 7"], channel }, dependencies: ["setup"] },
  ],
});
