# ENG-107 · TanStack DB spike

**Recommendation: go, with conditions.** One set of DB collections kept a conversation and a board in step through optimistic moves, rejections and badly ordered agent updates, and it survived server rendering. Three defaults would have caused bugs, so adopt it only with the [conditions](#conditions-for-adopting-it) below.

Tested with `@tanstack/db` and `@tanstack/react-db` 1.0.0-rc.1.10 and `@tanstack/query-db-collection` 1.5.5. The issue describes the release candidate as installed, but it was not a dependency, so this change adds it with exact versions.

## Who owns what

| Concern                                                | Owner  |
| ------------------------------------------------------ | ------ |
| Requests, retries, request caching and page fetching   | Query  |
| Entities that views read, joins and optimistic changes | DB     |
| Which version of a record wins                         | `data` |

- A collection's `queryFn` is the only reader of an entity's Query cache. Views use live queries. Reading the same entity with `useQuery` would bring back the second editable copy we want to avoid.
- Agent updates and write responses go into the collection through one function, `receiveTask`, which compares revisions. DB does not know about revisions.
- Data that is fetched, shown once and never shared or edited can stay in Query alone.

## Try it

Run `vp run dev` and open `/dev/shared-views` on the printed origin. The route is blocked in production. Moves take three seconds to save, which leaves time to press other buttons.

| Do this                                                                                   | Expect                                                                                    |
| ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Change a status in either view                                                            | Both views change at once and show "Saving…", then move to the next revision              |
| Change a status, then press **Agent: update the other task**                              | The other task moves while the first is still saving                                      |
| **Reject next move**, change a status, then **Agent: out-of-order and duplicate updates** | Both views end on the agent's r3, not the status from before the move                     |
| **Agent: out-of-order and duplicate updates**                                             | The log shows r3 applied, then r2 and the second r3 ignored                               |
| Do that, then **Refetch an outdated list**                                                | Both views stay on r3                                                                     |
| **Load older messages**, then **Agent: post a message** straight away                     | The older page appears above, and the new message stays at the end                        |
| Open `?viewer=Grace` and view the source                                                  | The HTML holds the messages, joined author names and both task cards for that viewer only |

`vp test run src/data/shared-views` covers the same cases without a browser.

## Problems found

Each of the first four has a workaround in `src/data/shared-views/store.ts`. Removing any one of them makes a test fail.

1. **A saving write blocks remote updates to the whole collection.** While an `onUpdate` handler or auto-committed transaction runs, DB queues every incoming change, including changes to other rows. A slow move would freeze the board. `moveTask` uses a manual transaction that stays pending during the request, which DB does not block on.
2. **A refetch can undo a newer update.** A Query result replaces the collection, so a list from a lagging server took a task from r2 back to r1. `queryFn` keeps any newer version already accepted.
3. **Rows under a pending move report the old revision.** Comparing an incoming update with the collection let r2 overwrite r3. `receiveTask` compares with a separate record of accepted versions.
4. **The default text ordering loads the entire history.** With locale ordering on `createdAt`, DB asked for one page and then for every message. `stringSort: "lexical"` gives bounded, cursor-based requests. It needs timestamps with a fixed number of decimal places; `z.iso.datetime()` does not require that today.
5. **Server renders leave work behind.** DB cleans up on one timer shared by the whole process, so live queries from one request were released during another. In 120 concurrent requests, the Workers runtime logged 58 cross-request warnings; cleaning up the client when the render finishes brought that to 0. No response contained another request's data in either case.

### Limitations without a workaround here

- A pending move hides other changes to the _same_ task. An agent's new title appears only once the move settles.
- Rolling back a move also rolls back later pending moves of the same task. The views show the older status until the later response arrives.
- Each page of history costs two requests: the page, and all messages that share its last timestamp.
- Tasks and actors are fetched once more after hydration, because cleaning up the loader's client drops their Query entries. Message pages are reused, but are sent as both Query and DB state.
- DB adds about 103 kB of compressed JavaScript to routes that use it, against a main bundle of about 120 kB. Route loaders are in the main bundle, so the spike's loader imports the store dynamically.
- Wrapping the Query adapter in `collectionOptions(id, factory)` loses row types in `client.collection()`. The store states them explicitly.

One approach was rejected: keeping the newest page in an ordinary collection and adding older pages by hand. The next refetch dropped the added history. The spike uses DB's on-demand mode.

## SSR and hydration

The loader creates a `DbClient`, preloads both views and returns the dehydrated state. The component creates its own client from that state. In 120 requests, sent 40 at a time with different viewers, every response had its own data in both views and no one else's. Chromium hydrated without errors, and each scenario above ran on a single document load.

This keeps DB out of the app-wide router. When DB is adopted, evaluate the official adapter, `@tanstack/react-router-with-db`, which adds streaming and does the cleanup in problem 5.

## Not tested

- A real backend, transport, reconnecting or catching up after missed events. The fixture backend orders all writes itself.
- Retrying a write safely (operation IDs) and conflict rules other than "the backend's order wins".
- Deleting tasks or messages, and creating records optimistically.
- Streamed SSR, the official router adapter, a deployed Worker, and navigating to or from the route in the browser.
- Large collections, memory in long sessions, several tabs, offline use, and browsers other than Chromium.

## Conditions for adopting it

1. Pin exact versions and rerun these tests on each upgrade until 1.0 is stable. Problems 1, 3 and 4 depend on DB's internal behaviour.
2. The backend contract gives every mutable record a revision that increases with each accepted write.
3. All writes go through named commands in `src/data/` that use the pending-transaction pattern. Don't use `onUpdate` handlers.
4. Message timestamps have a fixed precision, and time-ordered queries use lexical sorting.
5. Every server-side `DbClient` belongs to one request and is cleaned up when that request ends.

Reconsider if the first real transport cannot supply revisions, or if hiding same-task changes during a save proves confusing.
