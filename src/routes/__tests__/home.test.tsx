// @vitest-environment happy-dom
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

import { getRouter } from "#/router";

// Development tooling, and it needs a real browser.
vi.mock("@tanstack/react-devtools", () => ({ TanStackDevtools: () => null }));

let root: Root;
let router: ReturnType<typeof getRouter>;

async function open(path: string) {
  router = getRouter();
  router.update({
    context: router.options.context,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  await router.load();
  // The root route renders the whole document.
  root = createRoot(document);
  await act(async () => root.render(<RouterProvider router={router} />));
}

beforeEach(() => vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true));

afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

function find<T extends Element = HTMLElement>(selector: string, text = "") {
  const match = [...document.querySelectorAll<T>(selector)].find((element) =>
    element.textContent?.includes(text),
  );
  if (!match) throw new Error(`No ${selector} containing "${text}"`);
  return match;
}

async function click(element: HTMLElement) {
  await act(async () => {
    element.focus();
    element.click();
    await router.load();
  });
}

async function type(text: string) {
  const input = find<HTMLTextAreaElement>("textarea");
  await act(async () => {
    // Skips the setter React puts on the element, which would hide the change from it.
    Reflect.set(HTMLTextAreaElement.prototype, "value", text, input);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const heading = () => find("main h1").textContent;
const draft = () => find<HTMLTextAreaElement>("textarea").value;
const panelTitle = () => document.querySelector("aside h2")?.textContent;

it("opens on a populated conversation with no panel", async () => {
  await open("/");
  expect(heading()).toBe("#development");
  expect(document.querySelectorAll("[role=log] li").length).toBeGreaterThan(3);
  expect(find("nav a", "#development").getAttribute("aria-current")).toBe("page");
  expect(panelTitle()).toBeUndefined();
});

it("follows a linked task to its page, then closes and returns focus", async () => {
  await open("/");
  await click(find("[role=log] a", "Investigate why"));
  expect(panelTitle()).toMatch(/^Investigate why/);
  expect(document.activeElement).toBe(find("aside h2"));
  expect(heading()).toBe("#development");

  await click(find("aside a", "Authentication spec"));
  expect(panelTitle()).toMatch(/^Authentication spec/);

  await click(find("aside a", "Close"));
  expect(panelTitle()).toBeUndefined();
  expect(document.activeElement).toBe(find("[role=log] a", "Investigate why"));
});

it("returns focus to the channel when the sidebar link that opened a panel is hidden", async () => {
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  }));
  await open("/");
  await click(find("header button", "Show sidebar"));
  const link = find("nav a", "Session expiry warning");
  await click(link);
  // happy-dom focuses hidden elements; browsers don't.
  link.focus = () => {};

  await click(find("aside a", "Close"));
  expect(document.activeElement).toBe(find("main h1"));
});

it("sends a message to the open channel only", async () => {
  await open("/?channel=design");
  await type("Looks good to me");
  await click(find("button", "Send"));
  expect(find("[role=log] li:last-child").textContent).toContain("Looks good to me");
  expect(draft()).toBe("");

  await click(find("nav a", "#development"));
  expect(find("[role=log]").textContent).not.toContain("Looks good to me");
});

it("keeps an unsent draft with its channel", async () => {
  await open("/");
  await type("Not finished");
  await click(find("nav a", "#design"));
  expect(draft()).toBe("");
  await click(find("nav a", "#development"));
  expect(draft()).toBe("Not finished");
});

it("collapses and restores the sidebar", async () => {
  await open("/");
  const toggle = find("button", "Hide sidebar");
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
  await click(toggle);
  expect(toggle.textContent).toBe("Show sidebar");
  expect(toggle.getAttribute("aria-expanded")).toBe("false");
  await click(toggle);
  expect(toggle.getAttribute("aria-expanded")).toBe("true");
});

it.each([
  ["/?task=task-session-expiry", "#development", /^Investigate why/],
  ["/?channel=design&page=expiry-warning", "#design", /^Session expiry warning/],
])("opens the panel from a direct link (%s)", async (path, channel, title) => {
  await open(path);
  expect(heading()).toBe(channel);
  expect(panelTitle()).toMatch(title);
});

it.each(["?task=unknown", "?task=task-session-expiry&page=auth-spec", "?task=%5B1%5D"])(
  "opens no panel for an unknown or ambiguous link (%s)",
  async (query) => {
    await open(`/${query}`);
    expect(heading()).toBe("#development");
    expect(panelTitle()).toBeUndefined();
  },
);
