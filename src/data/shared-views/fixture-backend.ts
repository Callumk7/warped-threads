import { z } from "zod";
import { actorSchema } from "#/domain/actor";
import { messageSchema } from "#/domain/message";
import { taskSchema } from "#/domain/task";
import type { Actor } from "#/domain/actor";
import type { TaskId } from "#/domain/ids";
import type { Message } from "#/domain/message";
import type { Task, TaskStatus } from "#/domain/task";

// Private to the ENG-107 spike: an in-memory stand-in for the authority that orders task writes.

/** A task as the backend sends it. `revision` increases with every accepted write to the task. */
export type TaskRecord = Task & { revision: number };

/** `at` asks for every message with that timestamp; otherwise the newest `limit` before `before`. */
export type MessageRequest = { at?: string; before?: string; limit?: number };

const threadId = "auth-report";

function fixtures(viewer: string) {
  const actors = z.array(actorSchema).parse([
    { id: "viewer", kind: "human", name: viewer },
    { id: "triage", kind: "agent", name: "Triage agent" },
    { id: "builder", kind: "agent", name: "Build agent" },
  ]);
  const tasks = z
    .array(taskSchema)
    .parse([
      {
        id: "auth-fix",
        projectId: "auth",
        title: "Fix session expiry",
        status: "todo",
        assigneeId: "builder",
        references: [{ type: "message", id: "message-12" }],
      },
      {
        id: "auth-tests",
        projectId: "auth",
        title: "Cover the expiry window",
        status: "todo",
        assigneeId: null,
        references: [],
      },
    ])
    .map((task): TaskRecord => ({ ...task, revision: 1 }));
  // Messages 5 to 7 share a timestamp, so the first page boundary falls inside a group of ties.
  const messages = Array.from({ length: 12 }, (_, index) => {
    const number = index + 1;
    const minute = number >= 5 && number <= 7 ? 5 : number;
    return createMessage(number, minute, number % 3 === 0 ? "viewer" : "triage");
  });
  return { actors, tasks, messages };
}

function createMessage(number: number, minute: number, authorId: string): Message {
  const id = String(number).padStart(2, "0");
  return messageSchema.parse({
    id: `message-${id}`,
    container: { type: "thread", id: threadId },
    authorId,
    text: number === 12 ? "Tracking the fix in this task." : `Investigation note ${number}`,
    // Fixed precision, so timestamps sort the same as text.
    createdAt: `2026-01-05T09:${String(minute).padStart(2, "0")}:00.000Z`,
    references: number === 12 ? [{ type: "task", id: "auth-fix" }] : [],
  });
}

export type BackendOperation = "listTasks" | "listActors" | "listMessages" | "moveTask";

export function createFixtureBackend({
  viewer = "Ada",
  delay = async () => {},
}: {
  /** Differs per request in the SSR isolation checks. */
  viewer?: string;
  /** Runs before each response is delivered, after its result has been decided. */
  delay?: (operation: BackendOperation) => Promise<void>;
} = {}) {
  const seed = fixtures(viewer);
  const tasks = new Map(seed.tasks.map((task) => [task.id, task]));
  const messages = [...seed.messages];
  const messageRequests: MessageRequest[] = [];
  let rejectNextMove = false;
  let lagging = false;

  function write(id: TaskId, patch: Partial<Pick<Task, "title" | "status">>): TaskRecord {
    const current = tasks.get(id);
    if (!current) throw new Error(`Unknown task ${id}`);
    const next = { ...current, ...patch, revision: current.revision + 1 };
    tasks.set(id, next);
    return next;
  }

  return {
    /** Every message request received, to check that paging stays bounded. */
    messageRequests,

    async listTasks(): Promise<TaskRecord[]> {
      const snapshot = lagging ? seed.tasks : [...tasks.values()];
      await delay("listTasks");
      return snapshot;
    },

    async listActors(): Promise<Actor[]> {
      await delay("listActors");
      return seed.actors;
    },

    async listMessages(request: MessageRequest): Promise<Message[]> {
      messageRequests.push(request);
      const matching = messages
        .filter(({ createdAt }) => request.at === undefined || createdAt === request.at)
        .filter(({ createdAt }) => request.before === undefined || createdAt < request.before)
        .sort((a, b) => compare(b.createdAt, a.createdAt) || compare(b.id, a.id))
        .slice(0, request.limit);
      await delay("listMessages");
      return matching;
    },

    async moveTask(id: TaskId, status: TaskStatus): Promise<TaskRecord> {
      const rejected = rejectNextMove;
      rejectNextMove = false;
      const accepted = rejected ? undefined : write(id, { status });
      await delay("moveTask");
      if (!accepted) throw new Error("The backend rejected this move");
      return accepted;
    },

    /** The next move fails without changing the task. */
    rejectNextMove() {
      rejectNextMove = true;
    },

    /** Task lists come from a replica that never saw a write. */
    setLagging(value: boolean) {
      lagging = value;
    },

    /** An agent's accepted write. The caller decides when, and how often, to deliver it. */
    agentUpdatesTask: write,

    /** An agent's accepted message. The caller decides when to deliver it. */
    agentPostsMessage(): Message {
      const number = messages.length + 1;
      const message = createMessage(number, number, "builder");
      messages.push(message);
      return message;
    },
  };
}

function compare(a: string, b: string) {
  return a < b ? -1 : a > b ? 1 : 0;
}

export type FixtureBackend = ReturnType<typeof createFixtureBackend>;
