import { expect, it } from "vite-plus/test";

import type { ResourceRef } from "#/domain/resource-ref";

import { workspaceSample } from "../workspace-sample";

const { actors, channels, messages, pages, pageSections, project, tasks } = workspaceSample;

const ids: Record<ResourceRef["type"], string[]> = {
  channel: channels.map(({ id }) => id),
  message: messages.map(({ id }) => id),
  page: pages.map(({ id }) => id),
  task: tasks.map(({ id }) => id),
  project: [project.id],
  thread: [],
  block: [],
};

it("links only to records in the sample", () => {
  const references = [...messages, ...tasks, ...pages].flatMap((record) => record.references);
  expect(references.filter(({ type, id }) => !ids[type].includes(id))).toEqual([]);
});

it("has unique message IDs, known authors and conversations in time order", () => {
  expect(new Set(ids.message).size).toBe(messages.length);
  for (const { authorId } of messages) expect(actors.map(({ id }) => id)).toContain(authorId);
  for (const channel of channels) {
    const times = messages
      .filter(({ container }) => container.type === "channel" && container.id === channel.id)
      .map(({ createdAt }) => createdAt);
    expect(times.length).toBeGreaterThan(0);
    expect(times).toEqual([...times].sort());
  }
});

it("has text for every page", () => {
  for (const page of pages) expect(pageSections.get(page.id)?.length).toBeGreaterThan(0);
});
