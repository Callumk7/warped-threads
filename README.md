# Warped Threads

A workspace for conversations and project work, built with TanStack Start, Router and Query.

## Local development

From the repository root, with [Vite+](https://viteplus.dev/) installed:

```sh
vp install
vp run dev
```

Open <http://localhost:3000>. No database, credentials or environment file is required. The home route is a workspace with local sample data: switch channels, send messages, open a project board, add a task, change its status, create a task from a message and return to it, and open the tasks and pages that a conversation links to. Changes last until you refresh, which restores the sample. See [workspace data](docs/workspace-data.md) to read, change or reset records in code. In development, the TanStack Devtools button in the lower-left opens the Router and Query panels.

A local PostgreSQL database in Docker is available for upcoming persistence work, but the workspace does not need it yet. See [local database](docs/local-database.md) to start it, check the connection, query it from a server function and run Drizzle migrations.

Previews and spikes are kept at their own URLs, not linked from the workspace. The `/dev` routes return 404 in production.

| Path                                                          | What it shows                                                            |
| ------------------------------------------------------------- | ------------------------------------------------------------------------ |
| [`/preview`](http://localhost:3000/preview)                   | [Compact and spacious density](docs/density-preview.md)                  |
| [`/dev/workspace`](http://localhost:3000/dev/workspace)       | [Workspace navigation prototype](docs/workspace-navigation-prototype.md) |
| [`/dev/editor`](http://localhost:3000/dev/editor)             | [Rich text editor prototype](docs/rich-text-editor-prototype.md)         |
| [`/dev/database`](http://localhost:3000/dev/database)         | [Database check from the Worker](docs/local-database.md#start-and-check) |
| [`/dev/shared-views`](http://localhost:3000/dev/shared-views) | [TanStack DB spike](docs/tanstack-db-spike.md)                           |

See [frontend architecture](docs/frontend-architecture.md#frontend-boundaries) for module boundaries, import conventions and where to put tests.

## Checks and build

```sh
vp check
vp test
vp run build
```

The project build produces client and Cloudflare Worker bundles. Building and running locally do not deploy anything.

### Browser tests

Playwright runs the specs in `e2e/` in Chromium. `vp test` does not run them. Install the browser once, then run the suite:

```sh
vp exec playwright install chromium   # add --with-deps on a fresh Linux machine
vp run test:e2e
```

The command builds the app and serves the build on port 3100, so it runs alongside `vp run dev`. Each test opens `/` in a fresh browser context, which starts the workspace from its sample data; `e2e/support/workspace.ts` owns that reset. To test a server that is already running instead, such as the dev server, set `E2E_BASE_URL=http://localhost:3000`.

A failed test keeps a screenshot and trace in `test-results/`. Open the trace with `vp exec playwright show-trace <path>/trace.zip`, or the report with `vp exec playwright show-report`. Both folders are ignored by Git.

### ENG-102 verification

A fresh install and local start succeeded without an environment file or `DATABASE_URL`. The `/` response already contained the Warped Threads heading, and Chrome hydrated the page and opened both devtools panels without browser errors.

- `vp check`: passed formatting, lint and type checks.
- `vp test`: passed the router Query cache isolation test.
- `vp run build`: passed for the browser and Cloudflare Worker bundles.

## Deploy to Cloudflare

Sign in with `vp exec cf auth login`, then run `vp run deploy` from the repository root. This builds and uploads the `warped-threads` Worker configured in `cloudflare.config.ts`. Open the `workers.dev` URL printed by the deploy command and verify the home page loads. No database or application secrets are needed.
