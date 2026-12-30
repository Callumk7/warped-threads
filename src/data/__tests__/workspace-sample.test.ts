import { expect, it } from "vite-plus/test";

import type { ResourceRef } from "#/domain/resource-ref";

import { workspaceSample } from "../workspace-sample";

const { actors, channels, messages, pages, pageSections, project, tasks, threads } =
  workspaceSample;

const ids: Record<ResourceRef["type"], string[]> = {
  channel: channels.map(({ id }) => id),
  message: messages.map(({ id }) => id),
  page: pages.map(({ id }) => id),
  task: tasks.map(({ id }) => id),
  project: [project.id],
  thread: threads.map(({ id }) => id),
  block: [],
};

it("links only to records in the sample", () => {
  const references = [...messages, ...tasks, ...pages, ...threads].flatMap(
    (record) => record.references,
  );
  references.push(...threads.flatMap(({ anchor }) => anchor ?? []));
  expect(references.filter(({ type, id }) => !ids[type].includes(id))).toEqual([]);
});

it("has unique message IDs, known authors and conversations in time order", () => {
  expect(new Set(ids.message).size).toBe(messages.length);
  for (const { authorId } of messages) expect(actors.map(({ id }) => id)).toContain(authorId);
  for (const { id } of [...channels, ...threads]) {
    const times = messages
      .filter(({ container }) => container.id === id)
      .map(({ createdAt }) => createdAt);
    expect(times.length).toBeGreaterThan(0);
    expect(times).toEqual([...times].sort());
  }
});

it("has human and agent messages in channels and in the report thread", () => {
  for (const type of ["channel", "thread"]) {
    const authorIds = messages
      .filter(({ container }) => container.type === type)
      .map(({ authorId }) => authorId);
    const kinds = actors.filter(({ id }) => authorIds.includes(id)).map(({ kind }) => kind);
    expect(new Set(kinds)).toEqual(new Set(["human", "agent"]));
  }
});

it("has text for every page", () => {
  for (const page of pages) expect(pageSections.get(page.id)?.length).toBeGreaterThan(0);
});
