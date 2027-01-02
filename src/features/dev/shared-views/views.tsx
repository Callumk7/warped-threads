import { DbProvider, useLiveInfiniteQuery, useLiveQuery } from "@tanstack/react-db";
import type { DehydratedDbState } from "@tanstack/react-db";
import type { QueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import type { ReactNode } from "react";
import { createFixtureBackend } from "#/data/shared-views/fixture-backend";
import type { FixtureBackend } from "#/data/shared-views/fixture-backend";
import {
  boardQuery,
  conversationPageSize,
  conversationQuery,
  createSharedViewsStore,
  taskQuery,
} from "#/data/shared-views/store";
import type { SharedViewsStore } from "#/data/shared-views/store";
import { taskIdSchema } from "#/domain/ids";
import type { TaskId } from "#/domain/ids";
import { taskStatusSchema } from "#/domain/task";
import type { TaskStatus } from "#/domain/task";

const sharedTaskId = taskIdSchema.parse("auth-fix");
const otherTaskId = taskIdSchema.parse("auth-tests");
const statusLabels: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function SharedViewsPage({
  viewer,
  queryClient,
  hydrate,
}: {
  viewer: string | undefined;
  queryClient: QueryClient;
  hydrate: DehydratedDbState;
}) {
  const router = useRouter();
  const [{ backend, store }] = useState(() => {
    const backend = createFixtureBackend({
      viewer,
      // Slow moves leave time to deliver agent updates while one is pending.
      delay: (operation) => wait(operation === "moveTask" ? 3000 : 300),
    });
    const store = createSharedViewsStore({ queryClient, backend, hydrate });
    // Server renders never unmount. Without this, DB's shared cleanup timer releases the client
    // during a later request, which Cloudflare Workers warns about.
    router.serverSsr?.onRenderFinished(() => void store.client.cleanup());
    return { backend, store };
  });
  return (
    <DbProvider client={store.client}>
      <SharedViews backend={backend} store={store} />
    </DbProvider>
  );
}

function SharedViews({ backend, store }: { backend: FixtureBackend; store: SharedViewsStore }) {
  const [log, setLog] = useState<string[]>([]);
  const record = (entry: string) => setLog((entries) => [...entries, entry]);

  const move = async (id: TaskId, status: TaskStatus) => {
    try {
      await store.moveTask(id, status);
      record(`Move of ${id} confirmed`);
    } catch (error) {
      record(`Move of ${id} failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  };
  const deliver = (tasks: ReturnType<FixtureBackend["agentUpdatesTask"]>[]) => {
    for (const task of tasks) {
      const applied = store.receiveTask(task);
      record(`Agent update ${task.id} r${task.revision} ${applied ? "applied" : "ignored"}`);
    }
  };

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6 text-sm">
      <h1 className="text-xl font-semibold">Shared views · ENG-107 spike</h1>
      <div className="flex flex-wrap gap-2">
        <Button
          onClick={() => {
            backend.rejectNextMove();
            record("The backend will reject the next move");
          }}
        >
          Reject next move
        </Button>
        <Button
          onClick={() => {
            const older = backend.agentUpdatesTask(sharedTaskId, { status: "in_progress" });
            const newer = backend.agentUpdatesTask(sharedTaskId, {
              status: "done",
              title: "Fix session expiry (agent)",
            });
            deliver([newer, older, newer]);
          }}
        >
          Agent: out-of-order and duplicate updates
        </Button>
        <Button
          onClick={() =>
            deliver([backend.agentUpdatesTask(otherTaskId, { status: "in_progress" })])
          }
        >
          Agent: update the other task
        </Button>
        <Button onClick={() => void store.receiveMessage(backend.agentPostsMessage())}>
          Agent: post a message
        </Button>
        <Button
          onClick={async () => {
            backend.setLagging(true);
            await store.tasks.utils.refetch();
            backend.setLagging(false);
            record("Refetched an outdated task list");
          }}
        >
          Refetch an outdated list
        </Button>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <Conversation move={move} />
        <Board move={move} />
      </div>
      <section aria-labelledby="log-heading">
        <h2 id="log-heading" className="font-semibold">
          Log
        </h2>
        <ol role="log" aria-labelledby="log-heading" className="list-inside list-decimal">
          {log.map((entry, index) => (
            <li key={index}>{entry}</li>
          ))}
        </ol>
      </section>
    </main>
  );
}

type Move = (id: TaskId, status: TaskStatus) => Promise<void>;

function Conversation({ move }: { move: Move }) {
  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } = useLiveInfiniteQuery(
    conversationQuery,
    { pageSize: conversationPageSize },
  );
  return (
    <section aria-labelledby="conversation-heading" className="space-y-3">
      <h2 id="conversation-heading" className="font-semibold">
        Conversation
      </h2>
      {hasNextPage && (
        <Button disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
          {isFetchingNextPage ? "Loading…" : "Load older messages"}
        </Button>
      )}
      <ol className="space-y-2">
        {[...data].reverse().map((message) => (
          <li key={message.id} className="border-t pt-2">
            <strong>{message.authorName ?? "Unknown author"}</strong> {message.text}
            {message.references.map(
              (reference) =>
                reference.type === "task" && (
                  <LinkedTask key={reference.id} id={reference.id} move={move} />
                ),
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function LinkedTask({ id, move }: { id: TaskId; move: Move }) {
  const { data: task } = useLiveQuery({ query: taskQuery(id) });
  return task ? <TaskCard task={task} move={move} /> : <p>Task unavailable</p>;
}

function Board({ move }: { move: Move }) {
  const { data: tasks } = useLiveQuery({ query: boardQuery });
  return (
    <section aria-labelledby="board-heading" className="space-y-3">
      <h2 id="board-heading" className="font-semibold">
        Board
      </h2>
      {taskStatusSchema.options.map((status) => (
        <section key={status} aria-label={statusLabels[status]} className="border-t pt-2">
          <h3>{statusLabels[status]}</h3>
          {tasks
            .filter((task) => task.status === status)
            .map((task) => (
              <TaskCard key={task.id} task={task} move={move} />
            ))}
        </section>
      ))}
    </section>
  );
}

function TaskCard({
  task,
  move,
}: {
  task: {
    id: TaskId;
    title: string;
    status: TaskStatus;
    revision: number;
    $hasPendingWrites: boolean;
  };
  move: Move;
}) {
  return (
    <article aria-label={task.id} className="mt-2 rounded border p-2">
      <p>
        {task.title} · r{task.revision}
        {task.$hasPendingWrites && " · Saving…"}
      </p>
      <label>
        Status{" "}
        <select
          value={task.status}
          onChange={(event) =>
            void move(task.id, taskStatusSchema.parse(event.currentTarget.value))
          }
        >
          {taskStatusSchema.options.map((status) => (
            <option key={status} value={status}>
              {statusLabels[status]}
            </option>
          ))}
        </select>
      </label>
    </article>
  );
}

function Button(props: { children: ReactNode; disabled?: boolean; onClick: () => void }) {
  return (
    <button type="button" className="rounded border px-2 py-1 disabled:opacity-50" {...props} />
  );
}
