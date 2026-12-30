import { DbClient, safeRandomUUID } from "@tanstack/react-db";
import type { CollectionOptions, LocalOnlyCollectionUtils } from "@tanstack/react-db";

import type { ProjectId, TaskId } from "#/domain/ids";
import { messageSchema } from "#/domain/message";
import type { Message, MessageContainer } from "#/domain/message";
import type { ResourceRef } from "#/domain/resource-ref";
import { taskSchema, taskStatusSchema } from "#/domain/task";
import type { Task, TaskStatus } from "#/domain/task";
import { threadSchema } from "#/domain/thread";
import type { Thread, ThreadAnchor } from "#/domain/thread";

import { workspaceSample as sample } from "../workspace-sample";
import {
  actorsCollection,
  channelsCollection,
  messagesCollection,
  pagesCollection,
  projectsCollection,
  tasksCollection,
  threadsCollection,
} from "./collections";
import type { Positioned } from "./collections";

const positioned = <T extends object>(records: T[]): Positioned<T>[] =>
  records.map((record, position) => ({ ...record, position }));

/** Messages sort by timestamp as text, which needs the same number of decimals in all of them. */
const toTimestamp = (date: string | Date) => new Date(date).toISOString();

/**
 * The workspace's records, held in memory and seeded from the sample. Create one per browser
 * session and one per SSR request. See docs/workspace-data.md.
 */
export function createWorkspaceStore() {
  const client = new DbClient();
  const opened: { utils: LocalOnlyCollectionUtils; restore: () => void }[] = [];

  function open<T extends { id: string }>(
    options: CollectionOptions<T, T["id"], never, LocalOnlyCollectionUtils>,
    seed: T[],
  ) {
    // Without explicit types the RC resolves descriptors to its schema overload, as `never`.
    const collection = client.collection<T, T["id"], LocalOnlyCollectionUtils>(options);
    // A `DbClient` otherwise waits until after the first render, leaving server HTML empty.
    collection.startSyncImmediate();
    collection.insert(seed);
    opened.push({
      utils: collection.utils,
      restore() {
        // Views are notified after each change, so never pass through an empty collection.
        const missing = new Map(seed.map((record) => [record.id, record]));
        for (const { id } of collection.toArray) {
          const record = missing.get(id);
          if (record) collection.update(id, (draft) => void Object.assign(draft, record));
          else collection.delete(id);
          missing.delete(id);
        }
        if (missing.size > 0) collection.insert([...missing.values()]);
      },
    });
    return collection;
  }

  open(actorsCollection, sample.actors);
  const channels = open(channelsCollection, positioned(sample.channels));
  const projects = open(projectsCollection, positioned([sample.project]));
  const tasks = open(tasksCollection, positioned(sample.tasks));
  const pages = open(pagesCollection, positioned(sample.pages));
  const threads = open(threadsCollection, sample.threads);
  const messages = open(
    messagesCollection,
    sample.messages.map((message) => ({ ...message, createdAt: toTimestamp(message.createdAt) })),
  );
  let nextTaskPosition = tasks.size;

  /** Applies changes to several records in one step. If `change` throws, none are applied. */
  function applyTogether(change: () => void) {
    const transaction = client.createTransaction({
      autoCommit: false,
      mutationFn: async ({ transaction }) => {
        for (const { utils } of opened) utils.acceptMutations(transaction);
      },
    });
    transaction.mutate(change);
    // Nothing here waits for a backend, so the changes are final before this returns.
    void transaction.commit();
  }

  function assertExists({ type, id }: ResourceRef) {
    // Blocks have no records of their own yet.
    const records: { has: (id: never) => boolean } | undefined = {
      channel: channels,
      thread: threads,
      message: messages,
      project: projects,
      task: tasks,
      page: pages,
      block: undefined,
    }[type];
    if (!records?.has(id as never)) throw new Error(`Unknown ${type} ${id}`);
  }

  const newMessage = (container: MessageContainer, text: string) =>
    messageSchema.parse({
      id: `message-${safeRandomUUID()}`,
      container,
      authorId: sample.viewer.id,
      text,
      createdAt: toTimestamp(new Date()),
      references: [],
    });

  return {
    client,
    workspace: sample.workspace,
    /** Page text, which is not a record until an editor format is chosen. */
    pageSections: sample.pageSections,

    /** Adds a message from the current human to a channel or thread. */
    postMessage(container: MessageContainer, text: string): Message {
      assertExists(container);
      const message = newMessage(container, text);
      messages.insert(message);
      return message;
    },

    /** Starts a thread on a resource, together with its first message. */
    startThread(anchor: ThreadAnchor, text: string): Thread {
      assertExists(anchor);
      const thread = threadSchema.parse({
        id: `thread-${safeRandomUUID()}`,
        workspaceId: sample.workspace.id,
        title: null,
        anchor,
        references: [],
      });
      const message = newMessage({ type: "thread", id: thread.id }, text);
      applyTogether(() => {
        threads.insert(thread);
        messages.insert(message);
      });
      return thread;
    },

    /**
     * Adds a task to do. `source` is what it was created from, usually a message. The task holds
     * that reference itself, so neither can appear without the other.
     */
    createTask({
      projectId,
      title,
      source,
    }: {
      projectId: ProjectId;
      title: string;
      source?: ResourceRef;
    }): Task {
      assertExists({ type: "project", id: projectId });
      if (source) assertExists(source);
      const task = taskSchema.parse({
        id: `task-${safeRandomUUID()}`,
        projectId,
        title,
        status: "todo",
        assigneeId: null,
        references: source ? [source] : [],
      });
      tasks.insert({ ...task, position: nextTaskPosition++ });
      return task;
    },

    moveTask(id: TaskId, status: TaskStatus) {
      assertExists({ type: "task", id });
      const next = taskStatusSchema.parse(status);
      tasks.update(id, (task) => {
        task.status = next;
      });
    },

    /** Restores the sample in place. Open views update; IDs created since then stop resolving. */
    reset() {
      applyTogether(() => {
        for (const { restore } of opened) restore();
      });
    },
  };
}

export type WorkspaceStore = ReturnType<typeof createWorkspaceStore>;
