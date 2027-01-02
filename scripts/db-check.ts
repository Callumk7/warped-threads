// Checks that DATABASE_URL reaches PostgreSQL through Drizzle. Reads nothing from app tables.
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { describeDatabaseUrl, readDatabaseUrl } from "./database-url.ts";

let url: string;
try {
  url = readDatabaseUrl();
} catch (error) {
  console.error(`Database check failed: ${(error as Error).message}`);
  process.exit(1);
}

const target = describeDatabaseUrl(url);
const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 5000 });

try {
  await client.connect();
  const db = drizzle(client);
  const result = await db.execute<{ database: string; user: string; version: string }>(
    sql`select current_database() as database, current_user as "user", current_setting('server_version') as version`,
  );
  const row = result.rows[0];
  console.log(
    `Connected to ${target} as ${row.user}: database ${row.database}, PostgreSQL ${row.version}.`,
  );
} catch (error) {
  const { code, message } = error as { code?: string; message?: string };
  console.error(
    `Database check failed for ${target}: ${message ?? "unknown error"}${code ? ` (${code})` : ""}.`,
  );
  if (code === "ECONNREFUSED")
    console.error("Is the local database running? Start it with `vp run db:up`.");
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
