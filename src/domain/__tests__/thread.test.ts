import { expect, it } from "vite-plus/test";
import { threadSchema } from "../thread";

const thread = {
  id: "thread-1",
  workspaceId: "workspace-1",
  title: null,
  anchor: null,
  references: [],
};

it("accepts a standalone thread", () => {
  expect(threadSchema.parse(thread)).toEqual(thread);
});

it.each([
  { type: "message", id: "message-1" },
  { type: "task", id: "task-1" },
  { type: "page", id: "page-1" },
  { type: "block", id: "block-1" },
])("accepts a $type anchor", (anchor) => {
  expect(threadSchema.parse({ ...thread, anchor }).anchor).toEqual(anchor);
});

it("lets separate threads share an anchor", () => {
  const anchor = { type: "block", id: "block-1" };
  const first = threadSchema.parse({ ...thread, anchor });
  const second = threadSchema.parse({ ...thread, id: "thread-2", anchor });

  expect(first.anchor).toEqual(second.anchor);
  expect(first.id).not.toBe(second.id);
});

it.each([
  ["a missing anchor, so standalone is always explicit", undefined],
  ["a channel anchor", { type: "channel", id: "development" }],
  ["a thread anchor", { type: "thread", id: "thread-2" }],
  ["a project anchor", { type: "project", id: "project-1" }],
  ["an unknown anchor type", { type: "comment", id: "comment-1" }],
  ["an anchor without an ID", { type: "task" }],
  [
    "several anchors",
    [
      { type: "task", id: "task-1" },
      { type: "page", id: "page-1" },
    ],
  ],
])("rejects %s", (_, anchor) => {
  expect(threadSchema.safeParse({ ...thread, anchor }).success).toBe(false);
});

it("can reference resources that cannot be anchors", () => {
  const references = [
    { type: "channel", id: "development" },
    { type: "thread", id: "thread-2" },
  ];
  const parsed = threadSchema.parse({ ...thread, references });

  expect(parsed.references).toEqual(references);
  expect(parsed.anchor).toBeNull();
});
