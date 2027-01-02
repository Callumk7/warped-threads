import { defineConfig, devices } from "@playwright/test";

// Point at a server you already run, such as `vp run dev`, instead of building one.
const existingServer = process.env.E2E_BASE_URL;
const port = 3100; // Not the dev server's port, so both can run at once.

export default defineConfig({
  testDir: "e2e",
  outputDir: "test-results",
  forbidOnly: Boolean(process.env.CI),
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  use: {
    baseURL: existingServer ?? `http://localhost:${port}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // A production build, so the run tests current code without devtools or hot reload. Vite+
  // allows one dev server per project, but a preview runs alongside it.
  webServer: existingServer
    ? undefined
    : {
        command: `vp build && vp preview --port ${port} --strictPort`,
        url: `http://localhost:${port}`,
        reuseExistingServer: false,
        timeout: 120_000,
      },
});
