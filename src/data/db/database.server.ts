import { type Database, withConnection } from "./connection.server.ts";
import { parseDatabaseUrl } from "./connection-string.ts";

/**
 * Runs `run` with a database connection that lasts for this call only. Call it inside a server
 * function: a Worker can't reuse a socket that another request opened, so there is no shared pool.
 *
 * This is the only app code that knows where the connection string comes from. To use Hyperdrive,
 * read `env.HYPERDRIVE.connectionString` from `cloudflare:workers` here instead.
 */
export function withDatabase<T>(run: (db: Database) => Promise<T>): Promise<T> {
  return withConnection(parseDatabaseUrl(process.env.DATABASE_URL), run);
}
