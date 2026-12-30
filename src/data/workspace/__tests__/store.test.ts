import { createLiveQueryCollection, prepareLiveQueryValue } from "@tanstack/react-db";
import type { InitialQueryBuilder, LiveQueryCollectionConfig } from "@tanstack/react-db";
import { afterEach, expect, it, onTestFinished, vi } from "vite-plus/test";

import {
  channelIdSchema,
  messageIdSchema,
  projectIdSchema,
  taskIdSchema,
  threadIdSchema,
} from "#/domain/ids";
import type { Message } from "#/domain/message";
import type { Task } from "#/domain/task";
import type { Thread } from "#/domain/thread";

import { workspaceSample } from "../../workspace-sample";
import {
  actorsQuery,
  channelsQuery,
  messageQuery,
  messagesQuery,
  pagesQuery,
  projectQuery,
  projectsQuery,
  taskQuery,
  tasksQuery,
  threadQuery,
} from "../queries";
import { createWorkspaceStore } from "../store";
import type { WorkspaceStore } from "../store";

const development = { type: "channel", id: channelIdSchema.parse("development") } as const;
const design = { type: "channel", id: channelIdSchema.parse("design") } as const;
const reportThread = { type: "thread", id: threadIdSchema.parse("thread-session-expiry") } as const;
const report = { type: "message", id: messageIdSchema.parse("message-report") } as const;
const projectId = projectIdSchema.parse("authentication");
const expiryTask = taskIdSchema.parse("task-session-expiry");

afterEach(() => void vi.useRealTimers());

/** Subscribes to a query the way a mounted view does, recording each state it is told about. */
async function openView<Row extends { id: string }>(
  store: WorkspaceStore,
  query: (q: InitialQueryBuilder) => unknown,
) {
  const config = prepareLiveQueryValue({ query }, store.client) as LiveQueryCollectionConfig<any>;
  const view = createLiveQueryCollection(config);
  await view.preload();
  const rows = () => view.toArray as unknown as Row[];
  const ids = () => rows().map(({ id }) => id);
  const states: string[][] = [];
  const subscription = view.subscribeChanges(() => states.push(ids()));
  onTestFinished(() => subscription.unsubscribe());
  return { rows, ids, states };
}

const idsOf = (records: { id: string }[]) => records.map(({ id }) => id);

it("seeds every record once, in the sample's order", async () => {
  const store = createWorkspaceStore();
  const { actors, channels, project, tasks, pages, messages } = workspaceSample;

  expect((await openView(store, channelsQuery)).ids()).toEqual(idsOf(channels));
  expect((await openView(store, projectsQuery)).ids()).toEqual([project.id]);
  expect((await openView(store, tasksQuery)).ids()).toEqual(idsOf(tasks));
  expect((await openView(store, pagesQuery)).ids()).toEqual(idsOf(pages));
  expect((await openView(store, actorsQuery)).ids().sort()).toEqual(idsOf(actors).sort());
  for (const container of [development, design, reportThread]) {
    const expected = messages.filter((message) => message.container.id === container.id);
    expect((await openView(store, messagesQuery(container))).ids()).toEqual(idsOf(expected));
  }
});

it("reads one record by ID, and nothing for an unknown ID", async () => {
  const store = createWorkspaceStore();
  expect((await openView(store, messageQuery(report.id))).ids()).toEqual([report.id]);
  expect((await openView(store, projectQuery(projectId))).ids()).toEqual([projectId]);
  expect((await openView<Thread>(store, threadQuery(reportThread.id))).rows()).toMatchObject([
    { id: reportThread.id, anchor: report },
  ]);
  expect((await openView(store, taskQuery(taskIdSchema.parse("missing")))).ids()).toEqual([]);
});

it("shows a task move to every view", async () => {
  const store = createWorkspaceStore();
  const list = await openView<Task>(store, tasksQuery);
  const detail = await openView<Task>(store, taskQuery(expiryTask));

  store.moveTask(expiryTask, "done");

  expect(detail.rows()[0].status).toBe("done");
  expect(list.rows().find(({ id }) => id === expiryTask)?.status).toBe("done");
  expect(list.ids()).toEqual(idsOf(workspaceSample.tasks));
});

it("posts to one channel or thread as the current human", async () => {
  // The same second as a sample message, whose timestamp is written without milliseconds.
  vi.useFakeTimers({ now: new Date("2026-01-05T09:14:00.500Z"), toFake: ["Date"] });
  const store = createWorkspaceStore();
  const channel = await openView<Message>(store, messagesQuery(development));
  const thread = await openView<Message>(store, messagesQuery(reportThread));
  const channelBefore = channel.ids();

  const reply = store.postMessage(reportThread, "Thanks, that helps");

  expect(thread.rows().at(-1)).toMatchObject({
    id: reply.id,
    text: "Thanks, that helps",
    authorId: workspaceSample.viewer.id,
  });
  expect(channel.ids()).toEqual(channelBefore);
});

it("starts a thread together with its first message", async () => {
  const store = createWorkspaceStore();
  const thread = store.startThread(report, "Is production affected?");

  expect((await openView<Thread>(store, threadQuery(thread.id))).rows()).toMatchObject([
    { anchor: report },
  ]);
  const messages = await openView<Message>(store, messagesQuery({ type: "thread", id: thread.id }));
  expect(messages.rows().map(({ text }) => text)).toEqual(["Is production affected?"]);
});

it("creates a task and its source reference in one step", async () => {
  const store = createWorkspaceStore();
  const tasks = await openView<Task>(store, tasksQuery);

  const task = store.createTask({ projectId, title: "Check the release", source: report });

  const before = idsOf(workspaceSample.tasks);
  expect(tasks.states).toEqual([[...before, task.id]]);
  expect(tasks.rows().at(-1)).toMatchObject({ status: "todo", projectId, references: [report] });
});

it("changes nothing when a write is invalid", async () => {
  const store = createWorkspaceStore();
  const views = [
    await openView(store, tasksQuery),
    await openView(store, messagesQuery(development)),
  ];
  const missingMessage = { type: "message", id: messageIdSchema.parse("missing") } as const;
  const missingProject = projectIdSchema.parse("missing");

  const create = (overrides: object) => () =>
    store.createTask({ projectId, title: "Valid", source: report, ...overrides });
  expect(create({ source: missingMessage })).toThrow("Unknown message missing");
  expect(create({ projectId: missingProject })).toThrow("Unknown project missing");
  expect(create({ title: "  " })).toThrow("Expected non-blank text");
  expect(() => store.postMessage(development, "  ")).toThrow("Expected non-blank text");
  expect(() => store.startThread(missingMessage, "Hello")).toThrow("Unknown message missing");
  expect(() => store.startThread(report, "  ")).toThrow("Expected non-blank text");
  expect(() => store.moveTask(taskIdSchema.parse("missing"), "done")).toThrow("Unknown task");
  expect(() => store.moveTask(expiryTask, "paused" as "done")).toThrow("Invalid option");

  for (const { states } of views) expect(states).toEqual([]);
});

it("resets to the sample without showing an empty workspace", async () => {
  const store = createWorkspaceStore();
  const tasks = await openView<Task>(store, tasksQuery);
  const messages = await openView<Message>(store, messagesQuery(development));
  const sample = structuredClone({ tasks: tasks.rows(), messages: messages.rows() });
  store.moveTask(expiryTask, "done");
  store.createTask({ projectId, title: "Temporary" });
  store.postMessage(development, "Temporary");
  tasks.states.length = messages.states.length = 0;

  store.reset();

  expect({ tasks: tasks.rows(), messages: messages.rows() }).toEqual(sample);
  for (const [{ states }, seeded] of [
    [tasks, sample.tasks],
    [messages, sample.messages],
  ] as const) {
    expect(states.length).toBeGreaterThan(0);
    for (const ids of states) expect(ids).toEqual(expect.arrayContaining(idsOf(seeded)));
  }

  // Writes straight after a reset are kept, and it can be repeated.
  const task = store.createTask({ projectId, title: "After the reset" });
  await Promise.resolve();
  expect(tasks.ids().at(-1)).toBe(task.id);
  store.reset();
  expect(tasks.ids()).toEqual(idsOf(sample.tasks));
});

it("keeps stores separate and leaves the sample unchanged", async () => {
  const before = structuredClone(workspaceSample);
  const [first, second] = [createWorkspaceStore(), createWorkspaceStore()];
  const other = await openView<Task>(second, tasksQuery);

  first.moveTask(expiryTask, "done");
  first.createTask({ projectId, title: "Only in the first" });

  expect(other.states).toEqual([]);
  expect(other.ids()).toEqual(idsOf(before.tasks));
  expect(workspaceSample).toEqual(before);
});
