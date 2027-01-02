import { createFileRoute, notFound, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { Button } from "#/components/button";
import { checkDatabase } from "#/data/db/check";
import { withDatabase } from "#/data/db/database.server";

// Server functions have their own URL, so the route's check alone would not protect this one.
const checkFromWorker = createServerFn().handler(async () => {
  if (!import.meta.env.DEV) throw notFound();
  return withDatabase(checkDatabase);
});

export const Route = createFileRoute("/dev/database")({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  loader: () => checkFromWorker(),
  head: () => ({ meta: [{ title: "Database check" }] }),
  component: DatabaseCheck,
});

function DatabaseCheck() {
  const router = useRouter();
  return (
    <main className="p-4">
      <p>{Route.useLoaderData()}</p>
      <Button onClick={() => void router.invalidate()}>Check again</Button>
    </main>
  );
}
