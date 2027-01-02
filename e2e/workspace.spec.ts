import { expect, openSeededWorkspace, test } from "./support/workspace";

test("the home workspace loads and sends a message", async ({ workspace: page, browser }) => {
  const nav = page.getByRole("navigation", { name: "Workspace" });
  await expect(nav.getByRole("link", { name: "#design" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Authentication", exact: true })).toBeVisible();

  const timeline = page.getByRole("log", { name: "Messages in #development" });
  const text = "Smoke test message";
  await expect(timeline.getByText(text)).toHaveCount(0);

  const composer = page.getByRole("textbox", { name: "Message" });
  await composer.fill(text);
  await page.getByRole("button", { name: "Send" }).click();
  await expect(timeline.getByText(text)).toBeVisible();
  await expect(composer).toHaveValue("");

  // Another browser starts from the sample, not from this page's changes.
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await openSeededWorkspace(otherPage);
  await expect(otherPage.getByText(text)).toHaveCount(0);
  await other.close();
});
