# Local database

PostgreSQL 18 runs in Docker Compose for local development, and Drizzle Kit generates and applies migrations against it. No hosted account is needed. The workspace does not use the database yet: it still runs from [in-memory sample data](workspace-data.md), so `vp run dev` works without any of this. It only warns that `DATABASE_URL` is missing.

You need Docker with Compose v2 and the project toolchain (`vp install`).

## Start and check

```sh
cp .env.example .env   # once; .env is ignored by Git
vp run db:up           # starts PostgreSQL and waits until its health check passes
vp run db:check        # runs a query through Drizzle using DATABASE_URL
```

A working check prints one line, for example `Connected as warped to database warped_threads, PostgreSQL 18.7, system 7726282958071885864.` It reads no application tables. Failures name the host and database but never the password, and exit with status 1.

To check the app's own runtime, start `vp run dev` and open <http://localhost:3000/dev/database>. A server function runs the same query from the local Cloudflare Worker, and **Check again** repeats it from the browser. The line must match `db:check`: PostgreSQL gives every data directory its own system number, so equal lines mean both reached the same database. In production builds the page and its server function return not found without connecting.

Stop the database with `vp run db:down`. Stopping, restarting or rebooting keeps your data, because it lives in the named volume `warped-threads_postgres-data`. Starting never resets or seeds the database.

## Configuration

| Setting     | Where                    | Default                                                     |
| ----------- | ------------------------ | ----------------------------------------------------------- |
| Image       | `compose.yaml`           | `postgres:18-alpine`                                        |
| Port        | `POSTGRES_PORT` in env   | `5432`, bound to `127.0.0.1` only                           |
| Credentials | `compose.yaml`           | user `warped`, password `warped`, database `warped_threads` |
| Connection  | `DATABASE_URL` in `.env` | `postgres://warped:warped@127.0.0.1:5432/warped_threads`    |

The credentials are fixed local defaults and the port is not reachable from other machines. If port 5432 is taken, set `POSTGRES_PORT` (in your shell or `.env`) and change the port in `DATABASE_URL` to match.

Every checkout of the repository shares one database by default: `compose.yaml` fixes the Compose project name, so `db:down` or `db:reset` in one worktree also stops or erases it for the others. To give a checkout its own database, add a different project name and port to its `.env` and update `DATABASE_URL` to match:

```sh
COMPOSE_PROJECT_NAME=warped-threads-review
POSTGRES_PORT=5433
DATABASE_URL=postgres://warped:warped@127.0.0.1:5433/warped_threads
```

Variables already set in your shell override `.env`. Keep real credentials out of the repository: `.env` and `.env.*` are ignored, and only `.env.example` is committed. Vite exposes only `VITE_`-prefixed variables to the browser, so `DATABASE_URL` stays server-side. Never give it that prefix.

## Connecting from the app

Call `withDatabase` from `src/data/db/database.server.ts` inside a server function, and pass the Drizzle client it provides to services:

```ts
const listThings = createServerFn().handler(() => withDatabase((db) => queryThings(db)));
```

Services take a `Database` (a type-only import from `connection.server.ts`) and know nothing about the driver, the connection string or Cloudflare.

- **Driver:** `drizzle-orm/node-postgres` with `pg`, in both Node tooling and the Worker. The Worker needs the `nodejs_compat` flag, which `cloudflare.config.ts` sets.
- **Lifetime:** each `withDatabase` call opens one connection and closes it when the callback finishes or throws. A Worker can't reuse a socket that another request opened, so don't keep a client or pool in a module variable. Do all the work of a request in one call, and use `db.transaction` for writes that belong together.
- **Errors:** TanStack Start sends the message of an uncaught error to the browser. Messages from the adapter leave out credentials, SQL and query values. A failed query gives the browser only PostgreSQL's error code, and its message goes to the server log. The original error is in `cause`. Messages do name the database host, so handle errors in server functions that real users can reach.
- **Browser bundles:** Start refuses to build if browser code imports a `*.server.ts` file.

`cloudflare.config.ts` declares `DATABASE_URL` as a Worker secret, and the dev server fills it from `.env` or your shell. Restart the dev server after changing `.env`: its automatic restart can move to another port.

The secret is declared for development only, because Cloudflare refuses to deploy a Worker whose declared secrets are not set. When production gets a database, either declare the secret for every mode, or add a Hyperdrive binding and read `env.HYPERDRIVE.connectionString` in `withDatabase`. Nothing else needs to change. Neither has been tested yet.

## Migrations

Table definitions go in `src/data/db/schema.ts`. It is empty until the application schema is added. Drizzle Kit reads `drizzle.config.ts`, which loads `DATABASE_URL` the same way as the check.

```sh
vp run db:generate --name add-messages   # writes SQL to drizzle/ from the schema
vp run db:migrate                            # applies pending SQL files to DATABASE_URL
```

Review generated SQL and commit it with the schema change. `db:migrate` records applied files in `drizzle.__drizzle_migrations`, so running it again applies only new files. With the empty schema, `db:generate` reports no changes and `db:migrate` only creates that tracking table.

## Reset

Reset deletes the Docker volume and starts an empty database. It is a separate command that asks for confirmation on the command line:

```sh
vp run db:reset          # explains what it deletes and stops
vp run db:reset --yes    # deletes the local volume, then starts PostgreSQL again
```

It only removes this Compose project's volume and never connects to `DATABASE_URL`, so it cannot reset a database elsewhere. It does not migrate or seed afterwards; run `vp run db:migrate` yourself.
