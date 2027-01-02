import { sql } from "drizzle-orm";
import type { Database } from "./connection.server.ts";

/**
 * Identifies the connected database without reading application tables. PostgreSQL gives each
 * data directory a unique system identifier, so equal results mean the same database.
 */
export async function checkDatabase(db: Database): Promise<string> {
  const { rows } = await db.execute<{
    database: string;
    user: string;
    version: string;
    system: string;
  }>(
    sql`select current_database() as database, current_user as "user", current_setting('server_version') as version, system_identifier::text as system from pg_control_system()`,
  );
  const { database, user, version, system } = rows[0];
  return `Connected as ${user} to database ${database}, PostgreSQL ${version}, system ${system}.`;
}
