# Local database

PostgreSQL 18 runs in Docker Compose for local development, and Drizzle Kit generates and applies migrations against it. No hosted account is needed. The app does not use the database yet: it still runs from [in-memory sample data](workspace-data.md), so `vp run dev` works without any of this.

You need Docker with Compose v2 and the project toolchain (`vp install`).

## Start and check

```sh
cp .env.example .env   # once; .env is ignored by Git
vp run db:up           # starts PostgreSQL and waits until its health check passes
vp run db:check        # runs a query through Drizzle using DATABASE_URL
```

A working check prints the host, database, user and server version, for example `Connected to 127.0.0.1:5432/warped_threads as warped: database warped_threads, PostgreSQL 18.7.` It reads no application tables. Failures name the host and database but never the password, and exit with status 1.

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
