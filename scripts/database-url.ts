import { existsSync } from "node:fs";
import { parseDatabaseUrl } from "../src/data/db/connection-string.ts";

/**
 * Reads DATABASE_URL for local tooling, loading `.env` when it exists.
 * Values already set in the environment win over the file.
 */
export function readDatabaseUrl(): string {
  if (existsSync(".env")) process.loadEnvFile(".env");
  return parseDatabaseUrl(process.env.DATABASE_URL);
}
