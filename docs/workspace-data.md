# Workspace data

The home workspace reads and changes its records through one in-memory store, `src/data/workspace/`. The store starts from `src/data/workspace-sample.ts`. There is no backend, network access or browser storage.

It uses TanStack DB collections, as the [ENG-107 spike](tanstack-db-spike.md) recommends, but none of the spike's store or fixture backend.

## Lifetime

`workspaceStoreFor(router)` in `src/features/home/workspace-store.ts` creates a store the first time a router needs one, then returns the same store.

- **In the browser** there is one router per page load, so changes survive navigation and are lost on refresh.
- **On the server** each request has its own router, so each has its own store. It is cleaned up when the render finishes.
- **Hydration** needs no transferred data, because server and browser start from the same sample.

## Read

Use the queries in `src/data/workspace/queries.ts` under a `DbProvider`. Every view of a record updates when it changes.

```tsx
const store = workspaceStoreFor(useRouter());
// Inside <DbProvider client={store.client}>
const { data: tasks } = useLiveQuery({ query: tasksQuery });
const { data: task } = useLiveQuery({ query: taskQuery(id) }); // undefined if there is none
```

| Lists                                                                       | One record by ID                                           |
| --------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `actorsQuery`, `channelsQuery`, `projectsQuery`, `tasksQuery`, `pagesQuery` | `messageQuery`, `threadQuery`, `projectQuery`, `taskQuery` |
| `messagesQuery({ type: "channel", id })`, or `"thread"`, oldest first       |                                                            |
| `threadsQuery`, and `replyCountsQuery` for the number of replies in each    |                                                            |

DB sorts by ID unless told otherwise. Records in sidebar lists therefore have a `position`, which only exists in this store. New tasks go last.

## Write

Write only through the store. Each command validates its input with the domain schemas and throws before changing anything if the input is invalid or names an unknown record. Changes are visible as soon as the command returns.

| Command                                    | Effect                                                                                              |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `postMessage(container, text)`             | Adds a message from the current human to a channel or thread                                        |
| `startThread(anchor, text)`                | Adds a thread and its first message                                                                 |
| `createTask({ projectId, title, source })` | Adds an unassigned task to do. `source` is an optional reference, such as `{ type: "message", id }` |
| `moveTask(id, status)`                     | Changes a task's status                                                                             |
| `reset()`                                  | Restores the sample                                                                                 |

A task stores the reference to its source, so the two are created in one write. The source does not get a link back: backlinks are derived.

On a project board, **Add task** opens a title-only form that calls `createTask` for the current project. Cancelling the form writes nothing. The task detail panel calls `moveTask` when the status changes.

**Create task** on a channel message or thread reply opens the same form with a project picker and the message's first line as the title. It calls `createTask` with `source` set to that message. A message shows its own references and, derived from task references, the tasks created from it, each once with its live status. Board cards name the channel a task came from.

Task details link back to the source with `?channel=<channelId>&message=<messageId>`, adding `replyTo=<originalId>` for a reply so its thread opens. `message` highlights that message and focuses it instead of the panel heading.

Channel reply links use `?channel=<channelId>&replyTo=<messageId>`. The panel resolves the original in the selected channel only. Opening it does not create a thread. The first reply calls `startThread`; subsequent replies call `postMessage` on the same discussion. The channel uses `threadsQuery` and `replyCountsQuery` to show live counts without loading every reply body. Drafts are keyed by the original message, separately from channel drafts.

## Reset

- **In the browser:** refresh the page. Open `/` to also clear the open channel and panel.
- **In code or tests:** call `workspaceStoreFor(router).reset()`. Mounted views update. A panel showing a record created since the last reset closes. Unsent drafts are kept, because they belong to the view.

## Conditions from the spike

| Condition                              | Here                                                                                                                   |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Exact versions                         | Unchanged from the spike                                                                                               |
| Revisions on mutable records           | Not needed until something else can write. Add them with the first backend                                             |
| Named commands, pending transactions   | Commands only. Local writes finish immediately, so nothing stays pending. Backend writes will need the spike's pattern |
| Fixed-precision, lexically sorted time | The store writes all timestamps with milliseconds                                                                      |
| One server client per request          | Cleaned up when the render finishes                                                                                    |
