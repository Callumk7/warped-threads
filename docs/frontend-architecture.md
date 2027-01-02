# Warped Threads — Frontend architecture

**Status: Design draft.** The product direction below is agreed. The frontend design is a proposal to test before choosing a dedicated backend.

## Product direction

Warped Threads gives conversations and project work equal weight. One human may work with many agents concurrently, with more humans possible later. A user should be able to move between a discussion, the work it produced and the knowledge behind it without copying information between tools.

- **Threads are independent conversations.** They can stand alone, start from a message or serve as comments on other resources.
- **Pages support structured writing.** Start with Markdown-style editing, tables, nested pages and links to other resources. Configurable database blocks are out of scope for v1.
- **External agents come first.** MCP is the likely interface. Later, the app may host agents through an SDK so the user can initiate conversations and request input directly.
- **Targeted context is a goal, not a settled workflow.** Learn what agents need from real interactions before automating context selection.

## A workflow to design against

An external agent reports an authentication bug in `#development`. The user opens a thread on the report, creates a task from the message and links a section of the authentication spec. A second agent updates the task and posts findings in the thread. The user sees the new status on the board and in the conversation, then returns to the original report from the task.

The test is whether this works with **one task, one conversation and one source document**, even when the user and an agent make changes at the same time.

## Resource and conversation model

Give each addressable resource a stable ID. Use a typed reference such as `{ type: "task", id: "…" }` for links, previews, search results, bookmarks and context selection. Keep distinct schemas for each resource; shared addressing does not imply a single storage table.

| Relationship      | Meaning                                 | Example                                |
| ----------------- | --------------------------------------- | -------------------------------------- |
| Containment       | Where work is organised                 | A task belongs to a project            |
| Hierarchy         | Where a page sits                       | A page has a parent page               |
| Anchor            | What a discussion comments on           | A thread is attached to a block        |
| Reference         | What a resource links to                | A message mentions a task              |
| Assignment        | Who owns the work                       | A task is assigned to an agent         |
| Context selection | What to supply for a particular request | A user selects two messages and a page |

Keep structural relationships explicit. Use general references for cross-links and derive backlinks from them. Linking a resource does not move it or grant access to it.

### Threads and messages

A message belongs to one channel or one thread. A thread has its own ID, optional title and optional anchor. Several threads can share an anchor and be resolved separately. A thread may reference additional resources without acquiring more parents.

```mermaid
flowchart LR
    Channel -->|contains| Report[Message]
    Report -->|anchors| Discussion[Thread]
    Task -->|anchors| Review[Review thread]
    Block[Page block] -->|anchors| Comment[Comment thread]
    Discussion -->|contains| Reply[Reply]
    Reply -. references .-> Task
    Standalone[Standalone thread] -->|contains| Message
```

Reuse the same timeline, composer and message actions across channels, thread panels and document comments. Avoid deeply nested reply trees initially. Decide what happens to an anchored thread when its source is deleted before implementing deletion.

The schemas in `src/domain/` make these choices for the prototype:

- Channels, threads, messages, projects, tasks, pages and blocks can be referenced. Actors are credited or assigned by ID instead.
- Threads can be anchored to messages, tasks, pages and blocks. `anchor: null` marks a standalone thread.
- A block reference holds only the block ID, so it stays valid when the block moves to another page.
- Schemas validate one record at a time. Checking that referenced records exist belongs to `src/data/`.

### Pages and blocks

Keep page hierarchy separate from editor content. Pages can live at workspace or project level. Give blocks stable IDs so moving a paragraph does not break comments or links. This does not require storing every block as a separate record.

Prototype a shared editor with a lightweight message mode and richer page and task-description modes. Tiptap is a candidate, not a commitment. See the [ENG-103 prototype](rich-text-editor-prototype.md) for findings and a recommendation. Test headings, lists, checklists, quotes, code, tables, mentions and resource links. Evaluate structured JSON for editing and Markdown for interchange. Check that agent edits preserve block identity and app-specific references; plain Markdown alone may lose both.

## Workspace and navigation

Start with a collapsible unified sidebar, a primary view and a contextual panel. A task opened from a channel should leave the channel visible. A discussion opened from a board should preserve its filters and scroll position. Reuse detail views as standalone routes and panels.

| Example URL                        | User sees                         |
| ---------------------------------- | --------------------------------- |
| `/channels/development?thread=123` | Channel with replies open         |
| `/projects/warped/board?task=456`  | Board with task details open      |
| `/tasks/456`                       | The same task as a full page      |
| `/threads/123`                     | A direct link to the conversation |

Use validated search parameters for panels, filters and sorting. Test browser history, refresh and draft preservation before deciding whether in-app tabs or split views would help. Desktop density and sidebar layout remain open.

## Frontend boundaries

TanStack Start handles SSR and client hydration. `src/routes/__root.tsx` owns the HTML shell, head, scripts and devtools, and `src/router.tsx` creates a fresh Query client per router (and therefore per SSR request). `src/routeTree.gen.ts` is generated; change the route files, not the generated tree.

Create the directories below only when there is code to put in them. The home route (`/`) composes the workspace: it keeps the open channel, task or page in the URL (`?channel=design&task=…`) and passes links and callbacks to views in `src/features/`. This is a scaffold for trying layouts, not a decision between search parameters and the example URLs above.

| Area              | Responsibility                                                                      |
| ----------------- | ----------------------------------------------------------------------------------- |
| `src/routes/`     | Workspace shell, navigation, loading and composition                                |
| `src/features/`   | Channels, projects, tasks, pages, agents and inbox                                  |
| `src/modules/`    | Shared conversations, editors, references, resource previews and activity           |
| `src/components/` | Generic UI and layout primitives                                                    |
| `src/domain/`     | Zod schemas, IDs and relationships independent of UI, transport and database tables |
| `src/data/`       | Commands, live queries, collections, transport adapters and fixtures                |

### Imports and ownership

- Routes own URL state, loaders and composition. Keep feature implementations and route helpers outside `src/routes/`, in their owning feature or shared module. They import feature entry points, shared UI and public data operations; features and shared modules do not import route files. Pass route-derived values and callbacks into views so the same view can render as a page or a panel.
- Features compose shared modules. Do not deep-import another feature's internals; compose features at the route or move genuinely shared behaviour into `src/modules/`. Shared modules never import features. Generic components do not depend on product modules or data access.
- Routes, features and modules use named commands and queries from `src/data/`. Data adapters own transport and persistence details; UI and loaders do not import raw clients, endpoints or storage schemas. Start loaders can run on both server and client, so keep credentials and database clients behind a server-only boundary (for example, a Start server function).
- Domain schemas and types can be consumed by any layer. The domain must not import routing, UI, collections, transport or persistence code.
- Use relative imports within a module (for example `./message-list`) and `#/` for imports across `src/` boundaries (for example `#/domain/message`). Import documented exports, not another module's private files. Use `import type` for type-only dependencies.

### Styling

Style with Tailwind utilities in the markup. `src/styles.css` holds only Tailwind setup, shared tokens, density values and base rules. Colours are theme tokens (`bg-surface-muted`), and density-aware sizes come from the nearest `data-density` container (`px-row-x`, `text-ui`, `min-h-control`). Write a stylesheet only for markup we can't add classes to, and say why in the file. The one exception today is `src/features/dev/editor/editor.css`, for elements that Tiptap generates.

### Test placement

Put tests in a `__tests__/` directory beside the code they cover, named `*.test.ts` or `*.test.tsx`. For example, `src/domain/message.ts` is covered by `src/domain/__tests__/message.test.ts`. Route and cross-feature tests follow the same rule, so home route tests are in `src/routes/__tests__/`. `routeFileIgnorePattern` in `tsr.config.json` keeps those directories out of route generation. Use `vite-plus/test` and run `vp test`. Browser specs are the exception: they live in `e2e/`, named `*.spec.ts`, and run with `vp run test:e2e` (see the [README](../README.md#browser-tests)). Keep fixtures with the tests that use them unless they also serve as a runtime data adapter.

```mermaid
flowchart TD
    Routes[Routes and shell] --> Features
    Features --> Shared[Shared modules]
    Features --> Data[Commands and live queries]
    Shared --> Data
    Data --> Collections[Reactive collections]
    Data --> Transport[Transport adapter]
    Transport --> Source[Fixtures or future backend]
    Source -. remote changes .-> Collections
    Data --> Domain[Domain schemas]
```

### State ownership

- **TanStack Router:** active resources, open panels, filters and view selection. Loaders ensure the initial data is available.
- **TanStack Query:** remote fetching, retries, request caching and SSR hydration.
- **TanStack DB:** reactive collections and optimistic transactions. Views read shared entities from collections rather than maintaining independent editable copies in Query and DB. The [ENG-107 spike](tanstack-db-spike.md) recommends adopting it under the conditions listed there. The home workspace uses it for [local data](workspace-data.md).
- **React:** focus, transient editor state and menus. Persist drafts and preferences locally where needed.

Scope server-side clients and collections per request. On the client, load only the relevant workspace data. Page through message history and distinguish a partially loaded collection from a complete result.

### Writes and remote changes

Start with named operations such as `postMessage`, `createTaskFromMessage`, `moveTask` and `assignTask`. Implement them against fixtures first. The browser and MCP integration should eventually apply the same validation and permission rules, even if their transports differ.

For a task move, update the board optimistically, then reconcile the authoritative response and any incoming agent change by operation ID and revision. If the move fails, show the failure without overwriting a newer remote edit. Simulate duplicate delivery, reconnects and conflicting changes before choosing a sync protocol. This does not require event sourcing.

## Agents and targeted context

Treat humans and agents as actors for authorship, assignment and activity. Separate **identity** (who contributed), **integration** (how they connect), **session** (ongoing execution context) and **run** (one execution). A thread can outlive a session or involve several agents.

```mermaid
flowchart LR
    Actor[Agent identity] --> External[External MCP integration]
    Actor --> Hosted[Future hosted SDK integration]
    Actor -. optional tracking .-> Session
    Session --> Run
```

External agents may manage their own sessions. An MCP client that can post updates is not necessarily reachable from the app. Show controls such as sending a request or interrupting a run only when the integration supports them.

Start by letting the user select and preview specific resources. Keep the selection separate from permissions: the backend must check what the receiving agent can read. Learn whether requests need live references, fixed snapshots or both. Defer automatic retrieval, standing context bundles and orchestration until real workflows justify them.

## What the backend will need to support

| Frontend behaviour                        | Requirement to validate                                                 |
| ----------------------------------------- | ----------------------------------------------------------------------- |
| Deep links, backlinks and inline comments | Stable resource and block IDs; defined behaviour for deleted targets    |
| Concurrent human and agent edits          | Actor attribution, revisions and conflict handling                      |
| Optimistic writes and retries             | Idempotent operations and response correlation                          |
| Live boards, threads and inbox            | Incremental changes, deduplication and reconnect recovery               |
| Long conversations                        | Stable ordering and cursor pagination                                   |
| Targeted context                          | Permission-checked resource resolution and possibly versioned snapshots |
| Web and MCP clients                       | Consistent application operations and attributable activity             |

No dedicated service, storage schema, realtime transport or agent SDK has been selected.

## First prototype and decision points

1. **Workspace:** seed realistic actors, channels, projects and pages. Verify deep links, back navigation and draft preservation.
2. **Conversations:** build channel messages, standalone threads and anchored replies. Simulate an external agent posting while another view is active.
3. **Connected work:** create a task from a message, move it on a board and verify the conversation reflects remote changes without a route reload.
4. **Pages and context:** link a block, comment on it, move it and confirm the link still works. Preview selected resources for an agent request.

Use this workflow to decide whether the editor and reactive data layer fit, whether tabs are necessary, and what context and delivery guarantees the backend actually needs.
