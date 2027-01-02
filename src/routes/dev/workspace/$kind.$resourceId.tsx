import { createFileRoute, Link } from "@tanstack/react-router";
import { getPrototypeResource, prototypeResources } from "#/data/workspace-prototype";
import { resourceLink, validatePrototypeSearch } from "#/features/dev/workspace/links";
import { WorkspaceViews } from "#/features/dev/workspace/shell";

export const Route = createFileRoute("/dev/workspace/$kind/$resourceId")({
  validateSearch: validatePrototypeSearch,
  component: ResourceRoute,
});

function ResourceRoute() {
  const { kind, resourceId } = Route.useParams();
  const search = Route.useSearch();
  const { channel, thread, task } = prototypeResources;
  const resource = getPrototypeResource(kind, resourceId);
  if (!resource) {
    return (
      <main className="space-y-3 p-4">
        <h1 className="text-xl/normal font-[650]">Unknown prototype resource</h1>
        <Link {...resourceLink(channel)} className="underline">
          Return to #development
        </Link>
      </main>
    );
  }

  const panel =
    resource !== channel ? undefined : search.thread ? thread : search.task ? task : undefined;
  return <WorkspaceViews primary={resource} panel={panel} />;
}
