import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";
import { PrototypeShell } from "./-shell";
import css from "./-workspace.css?url";

export const Route = createFileRoute("/dev/workspace")({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  head: () => ({
    meta: [{ title: "Workspace navigation prototype" }],
    links: [{ rel: "stylesheet", href: css }],
  }),
  component: () => (
    <PrototypeShell>
      <Outlet />
    </PrototypeShell>
  ),
});
