import { test as base, expect, type Page } from "@playwright/test";

/**
 * Opens the home workspace in its seeded starting state.
 *
 * The workspace keeps its records in memory for one page load, and every test gets a fresh
 * browser context, so loading `/` is the whole reset. When the workspace gets a database, replace
 * this with a reset of a disposable test database that the harness created and passed to its own
 * server. Never reset a database named by the developer's environment.
 */
export async function openSeededWorkspace(page: Page) {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "#development" })).toBeVisible();
  // Server HTML shows before React takes over, and React ignores anything typed until then.
  // It marks each element it hydrates with a `__reactFiber$…` property.
  await page.waitForFunction(() => {
    const main = document.querySelector("main");
    return main !== null && Object.keys(main).some((key) => key.startsWith("__reactFiber$"));
  });
}

/** Fails the test on any uncaught error or `console.error`, such as a hydration mismatch. */
export const test = base.extend<{ workspace: Page }>({
  workspace: async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await openSeededWorkspace(page);
    await use(page);
    expect(errors, "browser errors").toEqual([]);
  },
});

export { expect };
