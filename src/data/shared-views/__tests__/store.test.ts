import { QueryClient } from "@tanstack/react-query";
import { createLiveQueryCollection, prepareLiveQueryValue } from "@tanstack/react-db";
import type { InitialQueryBuilder, LiveQueryCollectionConfig } from "@tanstack/react-db";
import { expect, it, onTestFinished } from "vite-plus/test";
import { taskIdSchema } from "#/domain/ids";
import { createFixtureBackend } from "../fixture-backend";
import {
  boardQuery,
  conversationPageSize,
  conversationQuery,
  createSharedViewsStore,
  loadSharedViews,
  taskQuery,
} from "../store";
import type { BackendOperation } from "../fixture-backend";
import type { SharedViewsStore } from "../store";

const authFix = taskIdSchema.parse("auth-fix");
const authTests = taskIdSchema.parse("auth-tests");

/** Subscribes to a query the way a mounted view does, without needing a DOM. */
async function openView<Row extends object>(
  store: SharedViewsStore,
  query: (q: InitialQueryBuilder) => unknown,
) {
  const config = prepareLiveQueryValue({ query }, store.client) as LiveQueryCollectionConfig<any>;
  const view = createLiveQueryCollection(config);
  await view.preload();
  const subscription = view.subscribeChanges(() => {});
  onTestFinished(() => subscription.unsubscribe());
  return { rows: () => view.toArray as unknown as Row[], utils: view.utils };
}

/** The board and the task card in the conversation, plus a way to hold backend responses. */
async function openTaskViews() {
  const held = new Map<BackendOperation, Promise<void>>();
  const backend = createFixtureBackend({ delay: async (operation) => held.get(operation) });
  const store = createSharedViewsStore({ queryClient: new QueryClient(), backend });
  type Row = { id: string; title: string; status: string; revision: number };
  const board = await openView<Row>(store, boardQuery);
  const card = await openView<Row>(store, taskQuery(authFix));
  return {
    backend,
    store,
    hold: (operation: BackendOperation) => {
      let resolve = () => {};
      held.set(operation, new Promise<void>((settle) => (resolve = settle)));
      return () => {
        held.delete(operation);
        resolve();
      };
    },
    /** The shared task as each view shows it, failing if they disagree. */
    sharedTask: () => {
      const onBoard = board.rows().find(({ id }) => id === authFix);
      expect(card.rows()).toEqual([onBoard]);
      return `${onBoard?.title}: ${onBoard?.status} r${onBoard?.revision}`;
    },
    otherTask: () => board.rows().find(({ id }) => id === authTests)?.status,
  };
}

it("shows a move in both views at once and keeps it when confirmed", async () => {
  const { store, hold, sharedTask } = await openTaskViews();
  const respond = hold("moveTask");

  const move = store.moveTask(authFix, "done");
  expect(sharedTask()).toBe("Fix session expiry: done r1");

  respond();
  await move;
  expect(sharedTask()).toBe("Fix session expiry: done r2");
});

it("returns both views to the newest remote version when a move is rejected", async () => {
  const { backend, store, hold, sharedTask } = await openTaskViews();
  const respond = hold("moveTask");
  backend.rejectNextMove();

  const move = store.moveTask(authFix, "done");
  store.receiveTask(
    backend.agentUpdatesTask(authFix, { title: "Fix token refresh", status: "in_progress" }),
  );
  // Known limitation: a pending move masks the whole row, so the new title waits for it to settle.
  expect(sharedTask()).toBe("Fix session expiry: done r1");

  respond();
  await expect(move).rejects.toThrow("rejected");
  expect(sharedTask()).toBe("Fix token refresh: in_progress r2");
});

it("shows remote updates to other tasks while a move is pending", async () => {
  const { backend, store, hold, otherTask } = await openTaskViews();
  const respond = hold("moveTask");

  const move = store.moveTask(authFix, "done");
  store.receiveTask(backend.agentUpdatesTask(authTests, { status: "in_progress" }));
  expect(otherTask()).toBe("in_progress");

  respond();
  await move;
});

it("ignores duplicate and out-of-order agent updates", async () => {
  const { backend, store, sharedTask } = await openTaskViews();
  const second = backend.agentUpdatesTask(authFix, { status: "in_progress" });
  const third = backend.agentUpdatesTask(authFix, { status: "done" });

  expect([third, second, third].map(store.receiveTask)).toEqual([true, false, false]);
  expect(sharedTask()).toBe("Fix session expiry: done r3");
});

it("ignores an out-of-order update that arrives while a move is pending", async () => {
  const { backend, store, hold, sharedTask } = await openTaskViews();
  const second = backend.agentUpdatesTask(authFix, { title: "Second" });
  const third = backend.agentUpdatesTask(authFix, { title: "Third" });
  const respond = hold("moveTask");
  backend.rejectNextMove();

  const move = store.moveTask(authFix, "done");
  store.receiveTask(third);
  store.receiveTask(second);
  respond();
  await expect(move).rejects.toThrow("rejected");

  expect(sharedTask()).toBe("Third: todo r3");
});

it("does not let a late response overwrite a newer agent update", async () => {
  const { backend, store, hold, sharedTask } = await openTaskViews();
  const respond = hold("moveTask");

  const move = store.moveTask(authFix, "in_progress");
  store.receiveTask(backend.agentUpdatesTask(authFix, { status: "done" }));
  respond();
  await move;

  expect(sharedTask()).toBe("Fix session expiry: done r3");
});

it("settles overlapping moves of one task on the backend's order", async () => {
  const { backend, store, hold, sharedTask } = await openTaskViews();
  backend.rejectNextMove();
  const respondToFirst = hold("moveTask");
  const first = store.moveTask(authFix, "in_progress");
  const respondToSecond = hold("moveTask");
  const second = store.moveTask(authFix, "done");
  expect(sharedTask()).toBe("Fix session expiry: done r1");

  respondToFirst();
  await expect(first).rejects.toThrow("rejected");
  // Known limitation: rolling back the first move also drops the second one's optimistic change.
  expect(sharedTask()).toBe("Fix session expiry: todo r1");

  respondToSecond();
  await second;
  expect(sharedTask()).toBe("Fix session expiry: done r2");
});

it("keeps newer rows when a refetch returns an older list", async () => {
  const { backend, store, sharedTask } = await openTaskViews();
  store.receiveTask(backend.agentUpdatesTask(authFix, { status: "done" }));
  backend.setLagging(true);

  await store.tasks.utils.refetch();

  expect(sharedTask()).toBe("Fix session expiry: done r2");
});

/** A subscribed conversation showing its newest page. */
async function openConversation() {
  const backend = createFixtureBackend();
  const store = createSharedViewsStore({ queryClient: new QueryClient(), backend });
  const view = await openView<{ id: string; authorName?: string }>(store, (q) =>
    conversationQuery(q).limit(conversationPageSize),
  );
  return {
    backend,
    store,
    rows: view.rows,
    ids: () => view.rows().map(({ id }) => Number(id.replace("message-", ""))),
    show: async (limit: number) => {
      const { setWindow } = view.utils as unknown as {
        setWindow: (window: { offset: number; limit: number }) => Promise<void> | true;
      };
      await setWindow({ offset: 0, limit });
    },
  };
}

it("joins messages to their authors", async () => {
  const { rows } = await openConversation();

  expect(rows().map(({ authorName }) => authorName)).toEqual([
    "Ada",
    "Triage agent",
    "Triage agent",
    "Ada",
    "Triage agent",
  ]);
});

it("keeps a message that arrives while an older page loads", async () => {
  const { backend, store, ids, show } = await openConversation();
  expect(ids()).toEqual([12, 11, 10, 9, 8]);

  const older = show(10);
  await store.receiveMessage(backend.agentPostsMessage());
  await older;

  expect(ids()).toEqual([13, 12, 11, 10, 9, 8, 7, 6, 5, 4]);
});

it("requests only the pages it shows", async () => {
  const { backend, store, show } = await openConversation();
  await show(10);

  expect(backend.messageRequests.length).toBeGreaterThan(0);
  expect(backend.messageRequests.every(({ at, limit }) => at !== undefined || limit)).toBe(true);
  expect(store.messages.size).toBeLessThan(12);
});

it("keeps loaded history and new messages when pages are refetched", async () => {
  const { backend, store, ids, show } = await openConversation();
  await show(10);
  // More than a page of news, so refetched pages no longer meet where they first did.
  for (let count = 0; count < 7; count++) {
    await store.receiveMessage(backend.agentPostsMessage());
  }
  await show(17);
  const before = ids();
  expect(before).toEqual([19, 18, 17, 16, 15, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3]);

  await store.messages.utils.refetch();

  expect(ids()).toEqual(before);
});

it("keeps data separate between concurrent requests", async () => {
  const load = async (viewer: string) => {
    const backend = createFixtureBackend({
      viewer,
      delay: () => new Promise((resolve) => setTimeout(resolve, 5)),
    });
    return JSON.stringify(await loadSharedViews({ queryClient: new QueryClient(), backend }));
  };
  const [ada, grace] = await Promise.all([load("Ada"), load("Grace")]);

  expect(ada).toContain("Ada");
  expect(ada).not.toContain("Grace");
  expect(grace).toContain("Grace");
  expect(grace).not.toContain("Ada");
});

it("ignores updates older than the rows it was hydrated with", async () => {
  const backend = createFixtureBackend();
  const stale = backend.agentUpdatesTask(authFix, { status: "in_progress" });
  backend.agentUpdatesTask(authFix, { status: "done" });
  const state = await loadSharedViews({ queryClient: new QueryClient(), backend });

  const store = createSharedViewsStore({
    queryClient: new QueryClient(),
    backend,
    hydrate: JSON.parse(JSON.stringify(state)),
  });

  expect(store.tasks.get(authFix)?.status).toBe("done");
  expect(store.receiveTask(stale)).toBe(false);
});
