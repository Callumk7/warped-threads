import { existsSync } from "node:fs";

/**
 * Reads DATABASE_URL for local tooling, loading `.env` when it exists.
 * Values already set in the environment win over the file.
 * Error messages never include the URL, because it may hold a password.
 */
export function readDatabaseUrl(): string {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const value = process.env.DATABASE_URL?.trim();
  if (!value) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env, or set DATABASE_URL in your shell.",
    );
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new Error(
      "DATABASE_URL is not a valid URL. Expected postgres://user:password@host:port/database.",
    );
  }
  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    throw new Error(
      `DATABASE_URL must start with postgres:// or postgresql://, not ${url.protocol}//.`,
    );
  }
  return value;
}

/** Describes a connection string without its credentials, for logs. */
export function describeDatabaseUrl(value: string): string {
  const url = new URL(value);
  return `${url.hostname}:${url.port || "5432"}${url.pathname}`;
}
