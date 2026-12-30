import { createFileRoute, Link } from "@tanstack/react-router";
import { getPrototypeResource, prototypeResources } from "#/data/workspace-prototype";
import { resourceLink, validatePrototypeSearch } from "./-links";
import { WorkspaceViews } from "./-shell";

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
      <main className="wp-view">
        <h1>Unknown prototype resource</h1>
        <Link {...resourceLink(channel)}>Return to #development</Link>
      </main>
    );
  }

  const panel =
    resource !== channel ? undefined : search.thread ? thread : search.task ? task : undefined;
  return <WorkspaceViews primary={resource} panel={panel} />;
}
