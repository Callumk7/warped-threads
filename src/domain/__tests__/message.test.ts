import { expect, it } from "vite-plus/test";
import { messageSchema } from "../message";

const message = {
  id: "message-1",
  container: { type: "channel", id: "development" },
  authorId: "agent-1",
  text: "Sessions expire early.",
  createdAt: "2026-01-05T09:00:00Z",
  references: [],
};

it.each([
  { type: "channel", id: "development" },
  { type: "thread", id: "thread-1" },
])("accepts a $type container", (container) => {
  expect(messageSchema.parse({ ...message, container }).container).toEqual(container);
});

it.each([
  ["no container", undefined],
  ["a null container", null],
  ["a resource that cannot contain messages", { type: "task", id: "task-1" }],
  ["a message container, which would nest replies", { type: "message", id: "message-2" }],
  ["an untyped container", { id: "development" }],
  ["a container without an ID", { type: "channel" }],
  ["both a channel and a thread", { type: "channel", id: "development", threadId: "thread-1" }],
  [
    "several containers",
    [
      { type: "channel", id: "development" },
      { type: "thread", id: "thread-1" },
    ],
  ],
])("rejects %s", (_, container) => {
  expect(messageSchema.safeParse({ ...message, container }).success).toBe(false);
});

it("keeps references separate from the container", () => {
  const references = [
    { type: "task", id: "task-1" },
    { type: "channel", id: "design" },
  ];
  const parsed = messageSchema.parse({ ...message, references });

  expect(parsed.references).toEqual(references);
  expect(parsed.container).toEqual(message.container);
});
