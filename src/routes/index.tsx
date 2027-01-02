import { createFileRoute } from "@tanstack/react-router";

import { Home } from "#/features/home/home";
import { validateHomeSearch } from "#/features/home/home-search";

export const Route = createFileRoute("/")({
  validateSearch: validateHomeSearch,
  component: HomeRoute,
});

function HomeRoute() {
  return <Home search={Route.useSearch()} />;
}
