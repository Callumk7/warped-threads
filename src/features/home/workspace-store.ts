import type { AnyRouter } from "@tanstack/react-router";

import { createWorkspaceStore } from "#/data/workspace/store";
import type { WorkspaceStore } from "#/data/workspace/store";

const stores = new WeakMap<AnyRouter, WorkspaceStore>();

/**
 * The router's workspace store, created on first use. The browser keeps one router, so changes
 * survive navigation. Each SSR request has its own, so nothing is shared between requests.
 */
export function workspaceStoreFor(router: AnyRouter): WorkspaceStore {
  const existing = stores.get(router);
  if (existing) return existing;

  const store = createWorkspaceStore();
  stores.set(router, store);
  // Server renders never unmount. Without this, DB's shared cleanup timer releases the client
  // during a later request, which Cloudflare Workers warns about.
  router.serverSsr?.onRenderFinished(() => void store.client.cleanup());
  return store;
}
