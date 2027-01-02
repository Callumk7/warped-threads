import { DrizzleQueryError } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import { describeDatabaseUrl } from "./connection-string.ts";

/** What services receive. They never see the driver, the connection string or a binding. */
export type Database = NodePgDatabase;

/**
 * Opens one connection, passes it to `run` and closes it, whether `run` succeeds or throws.
 *
 * TanStack Start sends the message of an uncaught error to the browser. Messages from here
 * therefore never hold credentials, SQL or query values. `cause` keeps the original error.
 */
export async function withConnection<T>(
  connectionString: string,
  run: (db: Database) => Promise<T>,
): Promise<T> {
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 5000 });
  // A dropped connection also rejects the query in progress. Without a listener, pg's extra
  // "error" event would be an uncaught exception.
  client.on("error", () => {});
  try {
    await client.connect().catch((error: unknown) => {
      // A DatabaseError is PostgreSQL's own reply, such as a rejected password, so it is running.
      const hint =
        error instanceof pg.DatabaseError
          ? ""
          : " If this is the local database, start it with `vp run db:up`.";
      throw new Error(
        `Could not connect to PostgreSQL at ${describeDatabaseUrl(connectionString)}: ${describeError(error)}.${hint}`,
        { cause: error },
      );
    });
    return await run(drizzle(client));
  } catch (error) {
    // Drizzle's message holds the SQL and its parameters, and PostgreSQL's can quote a value, as in
    // `invalid input syntax for type uuid: "…"`. Only the code is safe to send to the browser.
    if (error instanceof DrizzleQueryError) {
      const { code } = error.cause as { code?: string };
      console.error(`Database query failed: ${describeError(error.cause)}`);
      throw new Error(`Database query failed (${code ?? "no error code"}). See the server log.`, {
        cause: error,
      });
    }
    throw error;
  } finally {
    await client.end().catch(() => {});
  }
}

function describeError(error: unknown): string {
  const { code, message } = error as { code?: string; message?: string };
  return [message, code && `(${code})`].filter(Boolean).join(" ") || "unknown error";
}
