import { createMemoryHistory } from "@tanstack/react-router";
import { expect, it } from "vite-plus/test";
import { getRouter } from "#/router";
import { panelLink, resourceLink } from "#/routes/dev/workspace/-links";
import { prototypeResources } from "#/data/workspace-prototype";

const { channel, thread, task, page } = prototypeResources;
const channelPath = "/dev/workspace/channels/development";

it.each([
  ["?thread=auth-report", { thread: "auth-report" }],
  ["?task=auth-fix", { task: "auth-fix" }],
  ["?thread=auth-report&task=auth-fix", {}],
  ["?task=unknown", {}],
  ["?thread=%5B%22auth-report%22%5D", {}],
])("validates contextual panel deep links (%s)", (query, expected) => {
  const router = getRouter();
  router.update({
    context: router.options.context,
    history: createMemoryHistory({ initialEntries: [channelPath + query] }),
  });
  const match = router.matchRoutes(router.state.location).at(-1);
  expect(match?.routeId).toBe("/dev/workspace/$kind/$resourceId");
  expect(match?.search).toEqual(expected);
});

it("builds distinct history destinations for the workflow and the standalone task", () => {
  const router = getRouter();
  expect(router.buildLocation(resourceLink(channel)).href).toBe(channelPath);
  expect(router.buildLocation(panelLink(thread)).href).toBe(channelPath + "?thread=auth-report");
  expect(router.buildLocation(panelLink(task)).href).toBe(channelPath + "?task=auth-fix");
  expect(router.buildLocation(resourceLink(page)).href).toBe("/dev/workspace/pages/auth-spec");
  expect(router.buildLocation(resourceLink(task)).href).toBe("/dev/workspace/tasks/auth-fix");
});
