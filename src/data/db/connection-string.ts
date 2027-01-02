/**
 * Validates a PostgreSQL connection string.
 * Error messages never include the value, because it may hold a password.
 */
export function parseDatabaseUrl(input: string | undefined): string {
  const value = input?.trim();
  if (!value) {
    throw new Error(
      "DATABASE_URL is not set. For local development, copy .env.example to .env and restart the dev server.",
    );
  }
  let url: URL;
  try {
    url = new URL(value);
    // pg decodes these itself, and fails without saying which setting is wrong.
    decodeURIComponent(url.username + url.password + url.pathname);
    // An unescaped /, ? or # in the password ends the host early and leaves the rest of the
    // password, up to the @, in a part that describeDatabaseUrl prints. An @ in a query value looks
    // the same, so it must be written as %40.
    if (`${url.pathname}${url.search}${url.hash}`.includes("@")) throw new Error("misplaced @");
  } catch {
    throw new Error(
      "DATABASE_URL is not a valid URL. Expected postgres://user:password@host:port/database, with special characters in the password or after the host percent-encoded, such as %40 for @.",
    );
  }
  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    throw new Error("DATABASE_URL must start with postgres:// or postgresql://.");
  }
  return value;
}

/** Describes a connection string without its credentials, for logs. */
export function describeDatabaseUrl(value: string): string {
  const url = new URL(value);
  return `${url.hostname}:${url.port || "5432"}${url.pathname}`;
}
