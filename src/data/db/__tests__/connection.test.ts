import { createServer, type AddressInfo } from "node:net";
import { describe, expect, it } from "vite-plus/test";
import { withConnection } from "../connection.server";
import { describeDatabaseUrl, parseDatabaseUrl } from "../connection-string";

function messageFrom(input: string | undefined): string {
  try {
    return `accepted ${describeDatabaseUrl(parseDatabaseUrl(input))}`;
  } catch (error) {
    return (error as Error).message;
  }
}

describe("DATABASE_URL", () => {
  it("accepts a percent-encoded password and describes the target without credentials", () => {
    expect(messageFrom(" postgres://app:p%2Fss@db.example/work?sslmode=require ")).toBe(
      "accepted db.example:5432/work",
    );
  });

  it.each([undefined, "", "  "])("says how to fix a missing value (%j)", (input) => {
    expect(messageFrom(input)).toMatch(/not set.*\.env\.example/);
  });

  it.each([
    "12-hunter2",
    "mysql://app:12-hunter2@db.example/work",
    "postgres://app:12-hunter2%zz@db.example/work",
    // Each of these parses as a URL whose host is "app" and whose path, query or hash has the rest.
    "postgres://app:12/hunter2@db.example/work",
    "postgres://app:12?hunter2@db.example/work",
    "postgres://app:12#hunter2@db.example/work",
  ])("rejects %s without repeating the password", (input) => {
    const message = messageFrom(input);
    expect(message).toMatch(/^DATABASE_URL (is not a valid URL|must start with)/);
    expect(message).not.toMatch(/hunter2|12/);
  });
});

it("names the target but not the password when PostgreSQL is not running", async () => {
  // Take a free port, then close it so that nothing listens there.
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  await new Promise((resolve) => server.close(resolve));

  const error = await withConnection(`postgres://app:hunter2@127.0.0.1:${port}/work`, () =>
    Promise.resolve("connected"),
  ).catch((reason: Error) => reason.message);
  expect(error).toContain(`127.0.0.1:${port}/work`);
  expect(error).toContain("vp run db:up");
  expect(error).not.toContain("hunter2");
});
