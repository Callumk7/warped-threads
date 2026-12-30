import { createFileRoute } from "@tanstack/react-router";

import { Home } from "./-home";
import { validateHomeSearch } from "./-home-search";

export const Route = createFileRoute("/")({
  validateSearch: validateHomeSearch,
  component: HomeRoute,
});

function HomeRoute() {
  return <Home search={Route.useSearch()} />;
}
