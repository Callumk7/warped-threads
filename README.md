# Warped Threads

A workspace for conversations and project work, built with TanStack Start, Router and Query.

## Local development

From the repository root, with [Vite+](https://viteplus.dev/) installed:

```sh
vp install
vp run dev
```

Open <http://localhost:3000>. No database, credentials or environment file is required. The home route renders on the server; after hydration, the TanStack Devtools button in the lower-right opens the Router and Query panels.

The isolated density preview is at <http://localhost:3000/preview>. It compares compact and spacious layouts of the same conversation and linked task. Notes on the trade-offs are on that page and in [docs/density-preview.md](docs/density-preview.md).

See [frontend architecture](docs/frontend-architecture.md#frontend-boundaries) for module boundaries, import conventions and where to put tests.

## Checks and build

```sh
vp check
vp test
vp run build
```

The project build produces client and Cloudflare Worker bundles. Building and running locally do not deploy anything.

### ENG-102 verification

A fresh install and local start succeeded without an environment file or `DATABASE_URL`. The `/` response already contained the Warped Threads heading, and Chrome hydrated the page and opened both devtools panels without browser errors.

- `vp check`: passed formatting, lint and type checks.
- `vp test`: passed the router Query cache isolation test.
- `vp run build`: passed for the browser and Cloudflare Worker bundles.

## Deploy to Cloudflare

Sign in with `vp exec cf auth login`, then run `vp run deploy` from the repository root. This builds and uploads the `warped-threads` Worker configured in `cloudflare.config.ts`. Open the `workers.dev` URL printed by the deploy command and verify the home page loads. No database or application secrets are needed.
