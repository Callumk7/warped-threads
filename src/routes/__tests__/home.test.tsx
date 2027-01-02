// @vitest-environment happy-dom
// @vitest-environment-options {"settings":{"handleDisabledFileLoadingAsSuccess":true}}
import { createMemoryHistory, RouterProvider } from "@tanstack/react-router";
import { act } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";

import { workspaceSample } from "#/data/workspace-sample";
import { channelIdSchema, projectIdSchema, taskIdSchema } from "#/domain/ids";
import { ProjectBoard } from "#/features/projects/project-board";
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

async function type(text: string, selector = "textarea") {
  const input = find<HTMLTextAreaElement | HTMLInputElement>(selector);
  await act(async () => {
    // Skips the setter React puts on the element, which would hide the change from it.
    const prototype =
      input instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    Reflect.set(prototype, "value", text, input);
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

const timeline = () =>
  [...document.querySelectorAll("[role=log] li")].map((row) => row.textContent);

it("shows only the selected channel's messages, oldest first, with author names and kinds", async () => {
  await open("/");
  for (const channel of ["development", "design"]) {
    await click(find("nav a", `#${channel}`));
    const messages = workspaceSample.messages
      .filter(({ container }) => container.type === "channel" && container.id === channel)
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
    const rows = timeline();
    expect(rows).toHaveLength(messages.length);
    messages.forEach((message, index) => {
      const author = workspaceSample.actors.find(({ id }) => id === message.authorId)!;
      expect(rows[index]).toContain(author.name);
      expect(rows[index]).toContain(author.kind === "agent" ? "Agent" : "Human");
      expect(rows[index]).toContain(message.text);
    });
  }
});

it("retains one plain-text send and keeps drafts separate when switching channels", async () => {
  await open("/");
  await type("Not finished");
  await click(find("nav a", "#design"));
  expect(draft()).toBe("");
  const before = timeline();
  const text = "Looks <strong>good</strong> to me";
  await type(text);
  await click(find("button", "Send"));
  const sent = timeline();
  expect(sent).toEqual([...before, expect.stringContaining(text)]);
  expect(sent.at(-1)).toContain(workspaceSample.viewer.name);
  expect(sent.at(-1)).toContain("Human");
  expect(draft()).toBe("");

  await click(find("nav a", "#development"));
  expect(find("[role=log]").textContent).not.toContain(text);
  expect(draft()).toBe("Not finished");
  await click(find("nav a", "#design"));
  expect(timeline()).toEqual(sent);
  expect(draft()).toBe("");
});

it("rejects whitespace-only messages from both Send and Enter", async () => {
  await open("/");
  const before = timeline();
  await type(" \t\n ");
  expect(find<HTMLButtonElement>("button", "Send").disabled).toBe(true);
  await act(async () => {
    find("textarea").dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  });
  expect(timeline()).toEqual(before);
});

const replyDraft = () => find<HTMLTextAreaElement>("aside textarea").value;
const replies = () =>
  [...document.querySelectorAll("aside [role=log] li")].map((row) => row.textContent);

it("opens the report with chronological replies and adds one reply to the same thread", async () => {
  await open("/");
  const link = find("main a", "4 replies");
  await click(link);
  expect(panelTitle()).toBe("Session expiry");
  expect(find("aside article").textContent).toContain("Sessions expire early");
  const before = replies();
  expect(before).toEqual([
    expect.stringContaining("Opening a thread"),
    expect.stringContaining("Tracking the investigation"),
    expect.stringContaining("I can reproduce this"),
    expect.stringContaining("I will compare"),
  ]);
  await type("Check <staging> again", "aside textarea");
  await click(find("aside button", "Send"));
  expect(replyDraft()).toBe("");
  expect(link.textContent).toBe("5 replies");
  expect(replies()).toEqual([...before, expect.stringContaining("Check <staging> again")]);
  expect(replies().at(-1)).toContain(workspaceSample.viewer.name);
  expect(find("main [role=log]").textContent).not.toContain("Check <staging> again");
  await click(find("aside a", "Close"));
  await click(link);
  expect(replies()).toHaveLength(5);
});

it("starts one discussion on the first reply and reuses it after closing", async () => {
  await open("/");
  const link = find("main a", "Reply");
  await click(link);
  expect(replies()).toHaveLength(0);
  await type("   ", "aside textarea");
  expect(find<HTMLButtonElement>("aside button", "Send").disabled).toBe(true);
  await type("First reply", "aside textarea");
  await click(find("aside button", "Send"));
  expect(link.textContent).toBe("1 reply");
  expect(replies()).toEqual([expect.stringContaining("First reply")]);
  await click(find("aside a", "Close"));
  await click(link);
  await type("Second reply", "aside textarea");
  await click(find("aside button", "Send"));
  expect(link.textContent).toBe("2 replies");
  expect(replies()).toEqual([
    expect.stringContaining("First reply"),
    expect.stringContaining("Second reply"),
  ]);
});

it("keeps drafts separate between the channel, an existing thread and a new discussion", async () => {
  await open("/");
  await type("Channel draft");
  const report = find("main a", "4 replies");
  const other = find("main a", "Reply");
  await click(report);
  await type("Report draft", "aside textarea");
  await click(other);
  expect(replyDraft()).toBe("");
  await type("Other draft", "aside textarea");
  await click(report);
  expect(replyDraft()).toBe("Report draft");
  await click(find("aside a", "Close"));
  expect(draft()).toBe("Channel draft");
  await click(other);
  expect(replyDraft()).toBe("Other draft");
});

it.each(["Back", "Close"])(
  "restores thread opener focus and channel scroll on %s",
  async (action) => {
    await open("/");
    const log = find("main [role=log]");
    log.scrollTop = -120;
    const link = find("main a", "4 replies");
    await click(link);
    expect(document.activeElement).toBe(find("aside h2"));
    // Opening the split panel reflows the channel in a browser.
    log.scrollTop = -220;
    if (action === "Back") {
      await act(async () => {
        router.history.back();
        await router.load();
      });
    } else {
      await click(find("aside a", "Close"));
    }
    expect(panelTitle()).toBeUndefined();
    expect(document.activeElement).toBe(link);
    expect(find("main [role=log]")).toBe(log);
    expect(log.scrollTop).toBe(-120);
  },
);

it.each<[string, (log: HTMLElement) => Promise<void>]>([
  [
    "a channel message is sent",
    async () => {
      await type("Newest message", "main textarea");
      await click(find("main button", "Send"));
    },
  ],
  [
    "the channel is scrolled",
    async (log) => {
      log.dispatchEvent(new Event("wheel", { bubbles: true }));
      log.scrollTop = 0;
    },
  ],
])("keeps the new channel position on Close when %s beside a thread", async (_, move) => {
  await open("/");
  const log = find("main [role=log]");
  log.scrollTop = -120;
  await click(find("main a", "4 replies"));
  await move(log);
  expect(log.scrollTop).toBe(0);
  await click(find("aside a", "Close"));
  expect(log.scrollTop).toBe(0);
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

it.each([
  "?task=unknown",
  "?task=task-session-expiry&page=auth-spec",
  "?task=%5B1%5D",
  "?replyTo=message-report&task=task-session-expiry",
  "?channel=development&replyTo=design-ada-proposal",
])("opens no panel for an unknown or ambiguous link (%s)", async (query) => {
  await open(`/${query}`);
  expect(heading()).toBe("#development");
  expect(panelTitle()).toBeUndefined();
});

it("opens a project from a conversation and restores the channel and draft on Back", async () => {
  await open("/?channel=design");
  await type("Still drafting");
  await click(find("nav a", "Authentication"));
  expect(router.state.location.search).toMatchObject({ project: "authentication" });
  expect(heading()).toBe("Authentication");
  expect(document.querySelector("textarea")).toBeNull();
  expect([...document.querySelectorAll("main h2")].map((column) => column.textContent)).toEqual([
    "Todo",
    "In progress",
    "Done",
  ]);

  await act(async () => {
    router.history.back();
    await router.load();
  });
  expect(heading()).toBe("#design");
  expect(draft()).toBe("Still drafting");
});

it("filters out tasks from other projects even when their status matches", () => {
  const { project, tasks } = workspaceSample;
  const otherTask = {
    ...tasks[0],
    id: taskIdSchema.parse("other-task"),
    projectId: projectIdSchema.parse("other"),
    title: "Other project task",
  };
  const html = renderToString(
    <ProjectBoard
      project={project}
      tasks={[...tasks, otherTask]}
      renderTask={(task) => task.title}
    />,
  );
  expect(html).toContain(tasks[0].title);
  expect(html).not.toContain(otherTask.title);
});

it("keeps the board and panel in sync when a task moves, leaving an empty column", async () => {
  await open("/?project=authentication");
  const card = () => find("main a", "Investigate why");
  expect(card().closest("section")?.querySelector("h2")?.textContent).toBe("In progress");
  await click(card());
  expect(panelTitle()).toMatch(/^Investigate why/);
  expect(router.state.location.search).toMatchObject({
    project: "authentication",
    task: "task-session-expiry",
  });

  await act(async () => {
    workspaceStoreFor(router).moveTask(taskIdSchema.parse("task-session-expiry"), "done");
  });
  expect(find("aside dl").textContent).toContain("Done");
  expect(find("main section", "In progress").querySelectorAll("li")).toHaveLength(0);
  expect(card().closest("section")?.querySelector("h2")?.textContent).toBe("Done");
  expect(
    [...document.querySelectorAll("main a")].filter((link) =>
      link.textContent?.includes("Investigate why"),
    ),
  ).toHaveLength(1);

  await click(find("aside a", "Close"));
  expect(panelTitle()).toBeUndefined();
  expect(heading()).toBe("Authentication");
});

const todoColumn = () => find("main section", "Todo");
const columnOf = (title: string) =>
  find("main a", title).closest("section")?.querySelector("h2")?.textContent;
const cardsNamed = (title: string) =>
  [...document.querySelectorAll("main a")].filter((link) => link.textContent?.includes(title));

it("adds a task by title to the current project's Todo column", async () => {
  await open("/?project=authentication");
  const title = "Rotate the staging signing key";
  await click(find("main button", "Add task"));
  expect(find<HTMLButtonElement>("main button", "Add task").disabled).toBe(true);
  await type("   ", "main input");
  expect(find<HTMLButtonElement>("main button", "Add task").disabled).toBe(true);
  await type(title, "main input");
  await click(find("main button", "Add task"));

  expect(cardsNamed(title)).toHaveLength(1);
  expect(columnOf(title)).toBe("Todo");
  expect(todoColumn().textContent).toContain(title);
  expect(find("nav a", title).textContent).toContain("To do");
  expect(document.querySelector("main input")).toBeNull();
  expect(document.activeElement).toBe(find("main button", "Add task"));

  await click(find("nav a", "#development"));
  await click(find("nav a", "Authentication"));
  expect(cardsNamed(title)).toHaveLength(1);
  expect(columnOf(title)).toBe("Todo");
});

it("leaves the board unchanged when task creation is cancelled", async () => {
  await open("/?project=authentication");
  const before = [...document.querySelectorAll("main a")].map((link) => link.textContent);
  const sidebar = [...document.querySelectorAll("nav section[aria-label=Tasks] a")].map(
    (link) => link.textContent,
  );

  await click(find("main button", "Add task"));
  await type("Should not be created", "main input");
  await click(find("main button", "Cancel"));

  expect([...document.querySelectorAll("main a")].map((link) => link.textContent)).toEqual(before);
  expect(
    [...document.querySelectorAll("nav section[aria-label=Tasks] a")].map(
      (link) => link.textContent,
    ),
  ).toEqual(sidebar);
  expect(document.body.textContent).not.toContain("Should not be created");
  expect(document.activeElement).toBe(find("main button", "Add task"));

  await click(find("main button", "Add task"));
  expect(find<HTMLInputElement>("main input").value).toBe("");
});

it("changes a task's status from the detail panel and keeps it across navigation", async () => {
  await open("/?project=authentication");
  const title = "Investigate why";
  await click(find("main a", title));
  expect(panelTitle()).toMatch(/^Investigate why/);
  expect(find("aside button", "In progress").getAttribute("aria-pressed")).toBe("true");

  await click(find("aside button", "Done"));
  expect(find("aside button", "Done").getAttribute("aria-pressed")).toBe("true");
  expect(find("aside button", "In progress").getAttribute("aria-pressed")).toBe("false");
  expect(columnOf(title)).toBe("Done");
  expect(find("main section", "In progress").querySelectorAll("li")).toHaveLength(0);
  expect(cardsNamed(title)).toHaveLength(1);
  expect(find("nav a", title).textContent).toContain("Done");

  await click(find("aside button", "To do"));
  expect(columnOf(title)).toBe("Todo");
  expect(find("nav a", title).textContent).toContain("To do");

  await click(find("aside a", "Close"));
  await click(find("nav a", "#design"));
  expect(heading()).toBe("#design");
  await click(find("nav a", "Authentication"));
  expect(columnOf(title)).toBe("Todo");
  expect(cardsNamed(title)).toHaveLength(1);

  await click(find("main a", title));
  await click(find("aside button", "In progress"));
  expect(columnOf(title)).toBe("In progress");
});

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
  expect(find("nav section[aria-label=Tasks] a:last-child").textContent).toContain(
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

const inside = (container: Element, selector: string, text = "") => {
  const match = [...container.querySelectorAll<HTMLElement>(selector)].find((element) =>
    element.textContent?.includes(text),
  );
  if (!match) throw new Error(`No ${selector} containing "${text}"`);
  return match;
};
const sidebarTasks = () =>
  [...document.querySelectorAll("nav section[aria-label=Tasks] a")].map((link) => link.textContent);
const linksNamed = (title: string) =>
  [...document.querySelectorAll("a")].filter(
    (link) => link.textContent?.includes(title) && !link.closest("nav"),
  );

it("creates one linked task from a channel message and returns to it from the board", async () => {
  await open("/");
  const message = () => find("main article", "identity provider upgrade");
  const before = sidebarTasks();

  await click(inside(message(), "button", "Create task"));
  expect(find<HTMLSelectElement>("main select").selectedOptions[0].textContent).toBe(
    "Authentication",
  );
  expect(find<HTMLInputElement>("main input").value).toBe(
    "The identity provider upgrade is live on staging. Shout if sign-in behaves…",
  );
  await click(inside(message(), "button", "Cancel"));
  expect(sidebarTasks()).toEqual(before);
  expect(message().querySelector("a[href*=task]")).toBeNull();
  expect(document.activeElement).toBe(inside(message(), "button", "Create task"));

  const title = "Check sign-in after the upgrade";
  await click(inside(message(), "button", "Create task"));
  await type(title, "main input");
  await click(inside(message(), "button", "Create task"));
  expect(sidebarTasks()).toEqual([...before, expect.stringContaining(title)]);
  expect(inside(message(), "a", title).textContent).toBe(`Task · To do${title}`);
  expect(linksNamed(title)).toHaveLength(1);
  expect(document.querySelector("main select")).toBeNull();

  await click(find("nav a", "Authentication"));
  expect(columnOf(title)).toBe("Todo");
  expect(find("main a", title).textContent).toBe(`Task · From #development${title}`);
  await click(find("main a", title));
  await click(find("aside button", "Done"));
  expect(columnOf(title)).toBe("Done");

  await click(find("aside a", "Go to message"));
  expect(router.state.location.search).toEqual({
    channel: "development",
    message: "dev-alex-deploy",
  });
  expect(heading()).toBe("#development");
  expect(panelTitle()).toBeUndefined();
  expect(document.activeElement).toBe(message());
  expect(message().getAttribute("aria-current")).toBe("true");
  expect(inside(message(), "a", title).textContent).toBe(`Task · Done${title}`);
  expect(linksNamed(title)).toHaveLength(1);
  expect(sidebarTasks().filter((task) => task?.includes(title))).toHaveLength(1);
});

it("creates a task from a thread reply and returns to the reply in its thread", async () => {
  await open("/");
  await click(find("main a", "4 replies"));
  const reply = () => find("aside article", "I can reproduce this");
  expect(find("aside article").querySelector("button")).toBeNull();

  const title = "Reproduce on staging";
  await click(inside(reply(), "button", "Create task"));
  await type(title, "aside input");
  await click(inside(reply(), "button", "Create task"));
  expect(inside(reply(), "a", title).textContent).toBe(`Task · To do${title}`);
  expect(linksNamed(title)).toHaveLength(1);

  await click(inside(reply(), "a", title));
  expect(panelTitle()).toBe(title);
  expect(find("aside blockquote footer").textContent).toMatch(/in a thread in #development$/);
  await click(find("aside button", "In progress"));

  await click(find("nav a", "Authentication"));
  expect(find("main a", title).textContent).toBe(`Task · From a thread in #development${title}`);
  await click(find("main a", title));
  await click(find("aside a", "Go to message"));
  expect(router.state.location.search).toMatchObject({
    channel: "development",
    replyTo: "message-report",
  });
  expect(panelTitle()).toBe("Session expiry");
  expect(document.activeElement).toBe(reply());
  expect(reply().getAttribute("aria-current")).toBe("true");
  expect(inside(reply(), "a", title).textContent).toBe(`Task · In progress${title}`);
  expect(linksNamed(title)).toHaveLength(1);
  expect(sidebarTasks().filter((task) => task?.includes(title))).toHaveLength(1);
});
