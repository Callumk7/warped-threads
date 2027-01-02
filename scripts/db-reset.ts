// Deletes the local Docker Compose database volume and starts an empty database.
// It only touches the Compose project in compose.yaml, never the server named by DATABASE_URL.
import { spawnSync } from "node:child_process";

if (!process.argv.includes("--yes")) {
  console.error(
    [
      "This permanently deletes every table and row in the local Docker database, for every checkout that shares its Compose project.",
      "It does not apply migrations or seed data afterwards.",
      "To continue, run: vp run db:reset --yes",
    ].join("\n"),
  );
  process.exit(1);
}

function compose(...args: string[]) {
  const result = spawnSync("docker", ["compose", ...args], { stdio: "inherit" });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

compose("down", "--volumes");
compose("up", "--detach", "--wait");
console.log("The local database is empty. Apply migrations with `vp run db:migrate`.");
