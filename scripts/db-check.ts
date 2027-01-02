// Checks that DATABASE_URL reaches PostgreSQL through Drizzle. Reads nothing from app tables.
import { checkDatabase } from "../src/data/db/check.ts";
import { withConnection } from "../src/data/db/connection.server.ts";
import { readDatabaseUrl } from "./database-url.ts";

try {
  console.log(await withConnection(readDatabaseUrl(), checkDatabase));
} catch (error) {
  console.error(`Database check failed: ${(error as Error).message}`);
  process.exitCode = 1;
}
