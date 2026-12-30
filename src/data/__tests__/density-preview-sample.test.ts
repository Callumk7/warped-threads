import { expect, it } from "vite-plus/test";

import { actorById, densityPreviewSample } from "../density-preview-sample";

it("links the sample conversation to the investigation task", () => {
  const linked = densityPreviewSample.messages.filter((message) =>
    message.references.some(
      (reference) => reference.type === "task" && reference.id === densityPreviewSample.task.id,
    ),
  );

  expect(linked.length).toBeGreaterThan(0);
  expect(densityPreviewSample.task.references).toEqual(
    expect.arrayContaining([{ type: "message", id: densityPreviewSample.messages[0]?.id }]),
  );
});

it("includes long channel and actor names for truncation checks", () => {
  expect(densityPreviewSample.channels.some((channel) => channel.name.length > 32)).toBe(true);
  expect(densityPreviewSample.actors.longName.name.length).toBeGreaterThan(32);
  expect(actorById(densityPreviewSample, densityPreviewSample.actors.triage.id).kind).toBe("agent");
});
