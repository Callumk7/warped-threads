import { defineConfig } from "drizzle-kit";
import { readDatabaseUrl } from "./scripts/database-url.ts";

// Tooling only: drizzle-kit runs in Node against DATABASE_URL. See docs/local-database.md.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/data/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: readDatabaseUrl() },
  strict: true,
  verbose: true,
});
