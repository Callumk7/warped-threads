import { createFileRoute, notFound, Outlet } from "@tanstack/react-router";
import { PrototypeShell } from "#/features/dev/workspace/shell";

export const Route = createFileRoute("/dev/workspace")({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  head: () => ({
    meta: [{ title: "Workspace navigation prototype" }],
  }),
  component: () => (
    <PrototypeShell>
      <Outlet />
    </PrototypeShell>
  ),
});
