import { createFileRoute, redirect } from "@tanstack/react-router";
import { prototypeResources } from "#/data/workspace-prototype";
import { resourceLink } from "#/features/dev/workspace/links";

export const Route = createFileRoute("/dev/workspace/")({
  beforeLoad: () => {
    throw redirect({ ...resourceLink(prototypeResources.channel), replace: true });
  },
});
