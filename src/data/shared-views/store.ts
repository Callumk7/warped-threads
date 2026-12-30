import { parseLoadSubsetOptions, queryCollectionOptions } from "@tanstack/query-db-collection";
import { BTreeIndex, DbClient, collectionOptions, eq } from "@tanstack/react-db";
import type { QueryCollectionUtils } from "@tanstack/query-db-collection";
import type { QueryClient } from "@tanstack/react-query";
import type { DehydratedDbState, InitialQueryBuilder, LoadSubsetOptions } from "@tanstack/react-db";
import type { Actor } from "#/domain/actor";
import type { TaskId } from "#/domain/ids";
import type { Message } from "#/domain/message";
import type { TaskStatus } from "#/domain/task";
import type { FixtureBackend, MessageRequest, TaskRecord } from "./fixture-backend";

// ENG-107 spike. Query fetches; DB collections hold the rows every view reads. See
// docs/tanstack-db-spike.md for the behaviour each workaround below exists for.

type TaskUtils = QueryCollectionUtils<TaskRecord, TaskId>;
type MessageUtils = QueryCollectionUtils<Message>;

/** Live updates keep rows current, so remounting a view should not fetch them again. */
const staleTime = 60_000;

/** The newest version of each task this client has accepted, whatever delivered it. */
type AcceptedTasks = Map<TaskId, TaskRecord>;

/** Lets joins and ordered pages look rows up instead of scanning the collection. */
const indexed = { autoIndex: "eager", defaultIndexType: BTreeIndex } as const;

const queryClientOf = (client: DbClient) => client.requireDependency<QueryClient>("queryClient");
const backendOf = (client: DbClient) => client.requireDependency<FixtureBackend>("backend");
const acceptedOf = (client: DbClient) => client.requireDependency<AcceptedTasks>("acceptedTasks");

export const tasksCollection = collectionOptions("tasks", (client) =>
  queryCollectionOptions({
    id: "tasks",
    queryKey: ["shared-views", "tasks"],
    queryClient: queryClientOf(client),
    staleTime,
    getKey: (task: TaskRecord) => task.id,
    queryFn: async () => {
      const accepted = acceptedOf(client);
      // A list response replaces the collection, so it must not carry rows older than ours.
      return (await backendOf(client).listTasks()).map((task) => {
        const known = accepted.get(task.id);
        if (known && known.revision > task.revision) return known;
        accepted.set(task.id, task);
        return task;
      });
    },
  }),
);

export const actorsCollection = collectionOptions("actors", (client) =>
  queryCollectionOptions({
    id: "actors",
    queryKey: ["shared-views", "actors"],
    queryClient: queryClientOf(client),
    staleTime,
    ...indexed,
    getKey: (actor: Actor) => actor.id,
    queryFn: () => backendOf(client).listActors(),
  }),
);

export const messagesCollection = collectionOptions("messages", (client) =>
  queryCollectionOptions({
    id: "messages",
    queryKey: ["shared-views", "messages"],
    queryClient: queryClientOf(client),
    staleTime,
    // Loads only the pages a live query asks for.
    syncMode: "on-demand",
    ...indexed,
    getKey: (message: Message) => message.id,
    queryFn: ({ meta }) =>
      backendOf(client).listMessages(
        toMessageRequest(meta?.loadSubsetOptions as LoadSubsetOptions | undefined),
      ),
  }),
);

/** DB asks for a page before a timestamp, then for every message tied with the page's last one. */
function toMessageRequest(options: LoadSubsetOptions | undefined): MessageRequest {
  const createdAt = (where: LoadSubsetOptions["where"], operator: string) =>
    parseLoadSubsetOptions({ where }).filters.find(
      (filter) => filter.field.join(".") === "createdAt" && filter.operator === operator,
    )?.value as string | undefined;
  return {
    at: createdAt(options?.where, "eq"),
    before: createdAt(options?.cursor?.whereFrom, "lt"),
    limit: options?.limit,
  };
}

export const boardQuery = (q: InitialQueryBuilder) =>
  q.from({ task: tasksCollection }).orderBy(({ task }) => task.id);

export const taskQuery = (id: TaskId) => (q: InitialQueryBuilder) =>
  q
    .from({ task: tasksCollection })
    .where(({ task }) => eq(task.id, id))
    .findOne();

// The default locale ordering cannot be expressed as a cursor, so DB would load the whole history.
const newestFirst = { direction: "desc", stringSort: "lexical" } as const;

/** Newest first, joined to authors. */
export const conversationQuery = (q: InitialQueryBuilder) =>
  q
    .from({ message: messagesCollection })
    .join({ author: actorsCollection }, ({ message, author }) => eq(message.authorId, author.id))
    .orderBy(({ message }) => message.createdAt, newestFirst)
    .orderBy(({ message }) => message.id, newestFirst)
    .select(({ message, author }) => ({
      id: message.id,
      text: message.text,
      createdAt: message.createdAt,
      references: message.references,
      authorName: author?.name,
    }));

export const conversationPageSize = 5;

/** Create one per SSR request and one per mounted client view; never share it between requests. */
export function createSharedViewsStore({
  queryClient,
  backend,
  hydrate,
}: {
  queryClient: QueryClient;
  backend: FixtureBackend;
  hydrate?: DehydratedDbState;
}) {
  const accepted: AcceptedTasks = new Map();
  const client = new DbClient({ queryClient, backend, acceptedTasks: accepted });
  if (hydrate) client.hydrate(hydrate);
  // Without explicit types the RC resolves these descriptors to its schema overload, as `never`.
  const tasks = client.collection<TaskRecord, TaskId, TaskUtils>(tasksCollection);
  const messages = client.collection<Message, string | number, MessageUtils>(messagesCollection);
  for (const task of hydrate ? tasks.values() : []) accepted.set(task.id, task);

  /** Applies a task from any source. Returns false for duplicates and superseded versions. */
  function receiveTask(task: TaskRecord): boolean {
    // Compare with accepted versions, not the collection: a pending move shows an older revision.
    const known = accepted.get(task.id);
    if (known && known.revision >= task.revision) return false;
    accepted.set(task.id, task);
    void tasks.utils.writeUpsert(task);
    return true;
  }

  return {
    client,
    tasks,
    messages,
    receiveTask,

    /** Messages are immutable, so repeated delivery is harmless. */
    async receiveMessage(message: Message) {
      await messages.utils.writeUpsert(message);
    },

    /** Moves the task immediately, then settles on the backend's answer. Rejects if it refuses. */
    async moveTask(id: TaskId, status: TaskStatus) {
      // Kept pending while the request runs. A transaction that is persisting, including every
      // `onUpdate` handler, holds back remote updates to all rows in the collection.
      const move = client.createTransaction({ autoCommit: false, mutationFn: async () => {} });
      move.mutate(() =>
        tasks.update(id, (draft) => {
          draft.status = status;
        }),
      );
      // Rolling back one move also rolls back other pending moves of the same task.
      const isPending = () => move.state === "pending";
      try {
        receiveTask(await backend.moveTask(id, status));
        if (isPending()) await move.commit();
      } catch (error) {
        if (isPending()) move.rollback();
        throw error;
      }
    },
  };
}

export type SharedViewsStore = ReturnType<typeof createSharedViewsStore>;

/** Loads what the first render needs and returns it in a serializable form. */
export async function loadSharedViews(options: {
  queryClient: QueryClient;
  backend: FixtureBackend;
}): Promise<DehydratedDbState> {
  const { client, tasks } = createSharedViewsStore(options);
  try {
    await Promise.all([
      tasks.preload(),
      client.collection(actorsCollection).preload(),
      // One extra row tells the conversation whether an older page exists.
      client.preloadLiveQuery({
        query: (q) => conversationQuery(q).limit(conversationPageSize + 1),
      }),
    ]);
    return client.dehydrate();
  } finally {
    await client.cleanup();
  }
}
