// @vitest-environment happy-dom
// @vitest-environment-options {"settings":{"handleDisabledFileLoadingAsSuccess":true}}
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { act } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

import { channelIdSchema, projectIdSchema, taskIdSchema } from "#/domain/ids";
import { getRouter } from "#/router";

import { workspaceStoreFor } from "#/features/home/workspace-store";

// Development tooling, and it needs a real browser.
vi.mock("@tanstack/react-devtools", () => ({ TanStackDevtools: () => null }));

// React only treats a stylesheet with a URL as one, and hydration depends on that.
vi.mock("#/styles.css?url", () => ({ default: "/styles.css" }));

let root: Root;
let router: ReturnType<typeof getRouter>;

async function loadRouter(path: string) {
  const router = getRouter();
  router.update({
    context: router.options.context,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  await router.load();
  return router;
}

async function open(path: string) {
  router = await loadRouter(path);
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

const channelId = (id: string) => channelIdSchema.parse(id);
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

it("shows a task change in the sidebar, the conversation and the open panel", async () => {
  await open("/?task=task-session-expiry");
  await act(async () => {
    workspaceStoreFor(router).moveTask(taskIdSchema.parse("task-session-expiry"), "done");
  });
  expect(find("nav a", "Investigate why").textContent).toContain("Done");
  expect(find("[role=log] a", "Investigate why").textContent).toContain("Done");
  expect(find("aside dl").textContent).toContain("Done");
});

it("opens a created task with its source message", async () => {
  await open("/");
  const store = workspaceStoreFor(router);
  await act(async () => {
    const source = store.postMessage({ type: "channel", id: channelId("design") }, "Check sign-in");
    store.createTask({
      projectId: projectIdSchema.parse("authentication"),
      title: "Check the release",
      source: { type: "message", id: source.id },
    });
  });
  expect(find("nav section:nth-of-type(2) a:last-child").textContent).toContain(
    "Check the release",
  );
  await click(find("nav a", "Check the release"));
  expect(find("aside blockquote").textContent).toBe("Check sign-inAda Lovelace in #design");
});

it("keeps changes after leaving the workspace, until it is reset", async () => {
  await open("/");
  await type("Still here");
  await click(find("button", "Send"));

  await act(async () => router.navigate({ to: "/preview" }));
  expect(find("h1").textContent).toBe("Compact and spacious density");
  await act(async () => router.navigate({ to: "/" }));
  expect(find("[role=log]").textContent).toContain("Still here");

  await act(async () => workspaceStoreFor(router).reset());
  expect(find("[role=log]").textContent).not.toContain("Still here");
  expect(find("[role=log]").textContent).toContain("Sessions expire early");
});

it("renders each request from its own sample and hydrates it without a mismatch", async () => {
  const path = "/?channel=design&task=task-expiry-warning";
  const [first, second] = await Promise.all([loadRouter(path), loadRouter(path)]);
  workspaceStoreFor(first).postMessage(
    { type: "channel", id: channelId("design") },
    "Only in the first request",
  );
  expect(renderToString(<RouterProvider router={first} />)).toContain("Only in the first request");

  const html = renderToString(<RouterProvider router={second} />);
  expect(html).not.toContain("Only in the first request");
  expect(html).toContain("Could we warn them a few minutes before?");
  document.replaceChildren(new DOMParser().parseFromString(html, "text/html").documentElement);

  router = await loadRouter(path);
  const onRecoverableError = vi.fn();
  await act(async () => {
    root = hydrateRoot(document, <RouterProvider router={router} />, { onRecoverableError });
  });
  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(panelTitle()).toMatch(/^Warn people/);
});
