import { expect, it } from "vite-plus/test";
import { taskIdSchema } from "../ids";
import { resourceRefSchema } from "../resource-ref";
import type { ResourceRef } from "../resource-ref";

it.each(["channel", "thread", "message", "project", "task", "page", "block"])(
  "accepts a %s reference",
  (type) => {
    const ref = { type, id: "target-1" };

    expect(resourceRefSchema.parse(ref)).toEqual(ref);
  },
);

it.each([
  ["an unknown type", { type: "comment", id: "target-1" }],
  ["an actor, which is assigned or credited rather than linked", { type: "actor", id: "ada" }],
  ["a missing type", { id: "target-1" }],
  ["a missing ID", { type: "task" }],
  ["an empty ID", { type: "task", id: "" }],
  ["an ID containing whitespace", { type: "task", id: "task 1" }],
  ["a non-string ID", { type: "task", id: 1 }],
  ["extra keys", { type: "block", id: "block-1", pageId: "page-1" }],
])("rejects %s", (_, ref) => {
  expect(resourceRefSchema.safeParse(ref).success).toBe(false);
});

it("ties the ID to the reference type at compile time", () => {
  const id = taskIdSchema.parse("task-1");
  const taskRef: ResourceRef = { type: "task", id };
  // @ts-expect-error A task ID cannot address a page.
  const pageRef: ResourceRef = { type: "page", id };

  expect(taskRef.id).toBe(pageRef.id);
});
