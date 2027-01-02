import { createFileRoute, notFound } from "@tanstack/react-router";
import { SharedViewsPage } from "#/features/dev/shared-views/views";

export const Route = createFileRoute("/dev/shared-views")({
  validateSearch: (search: Record<string, unknown>) => ({
    viewer: typeof search.viewer === "string" && search.viewer.trim() ? search.viewer : undefined,
  }),
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  loaderDeps: ({ search }) => ({ viewer: search.viewer }),
  // The spike has no server. Each request, and later each browser view, seeds its own backend.
  loader: async ({ context, deps }) => {
    // Loaders are part of the main bundle. Importing here keeps TanStack DB and Zod out of it.
    const [{ createFixtureBackend }, { loadSharedViews }] = await Promise.all([
      import("#/data/shared-views/fixture-backend"),
      import("#/data/shared-views/store"),
    ]);
    return loadSharedViews({
      queryClient: context.queryClient,
      backend: createFixtureBackend({
        viewer: deps.viewer,
        delay: () => new Promise((resolve) => setTimeout(resolve, 50)),
      }),
    });
  },
  head: () => ({ meta: [{ title: "TanStack DB shared views spike" }] }),
  component: SharedViewsRoute,
});

function SharedViewsRoute() {
  const { viewer } = Route.useSearch();
  const { queryClient } = Route.useRouteContext();
  return (
    <SharedViewsPage
      key={viewer}
      viewer={viewer}
      queryClient={queryClient}
      hydrate={Route.useLoaderData()}
    />
  );
}
