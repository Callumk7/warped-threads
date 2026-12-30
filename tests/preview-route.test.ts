import { expect, it } from "vite-plus/test";

import { getRouter } from "../src/router";

it("registers the isolated density preview route", () => {
  const router = getRouter();
  const match = router.matchRoutes("/preview");

  expect(match.some((route) => route.routeId === "/preview")).toBe(true);
});
