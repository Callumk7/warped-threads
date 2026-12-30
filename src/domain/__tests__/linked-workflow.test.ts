import { expect, it } from "vite-plus/test";
import { actorSchema } from "../actor";
import { channelSchema } from "../channel";
import { messageSchema } from "../message";
import { blockSchema, pageSchema } from "../page";
import { projectSchema } from "../project";
import { taskSchema } from "../task";
import { threadSchema } from "../thread";
import { workspaceSchema } from "../workspace";

// The workflow in docs/frontend-architecture.md: a report in a channel leads to a discussion, a
// task and a section of a page.
it("links a conversation, its task and its source page", () => {
  const workspace = workspaceSchema.parse({ id: "warped", name: "Warped" });
  const human = actorSchema.parse({ id: "ada", kind: "human", name: "Ada" });
  const agent = actorSchema.parse({ id: "triage", kind: "agent", name: "Triage agent" });
  const channel = channelSchema.parse({
    id: "channel-1",
    workspaceId: workspace.id,
    name: "development",
  });
  const project = projectSchema.parse({
    id: "project-1",
    workspaceId: workspace.id,
    name: "Authentication",
  });
  const page = pageSchema.parse({
    id: "page-1",
    workspaceId: workspace.id,
    projectId: project.id,
    parentPageId: null,
    title: "Authentication spec",
    references: [],
  });
  const block = blockSchema.parse({ id: "block-1", pageId: page.id });
  const report = messageSchema.parse({
    id: "message-1",
    container: { type: "channel", id: channel.id },
    authorId: agent.id,
    text: "Sessions expire early.",
    createdAt: "2026-01-05T09:00:00Z",
    references: [],
  });
  const task = taskSchema.parse({
    id: "task-1",
    projectId: project.id,
    title: "Fix session expiry",
    status: "todo",
    assigneeId: agent.id,
    references: [
      { type: "message", id: report.id },
      { type: "block", id: block.id },
    ],
  });
  const discussion = threadSchema.parse({
    id: "thread-1",
    workspaceId: workspace.id,
    title: null,
    anchor: { type: "message", id: report.id },
    references: [],
  });
  const reply = messageSchema.parse({
    id: "message-2",
    container: { type: "thread", id: discussion.id },
    authorId: human.id,
    text: "Tracking this in a task.",
    createdAt: "2026-01-05T09:05:00Z",
    references: [{ type: "task", id: task.id }],
  });

  expect(reply.container.id).toBe(discussion.id);
  expect(discussion.anchor).toEqual({ type: "message", id: report.id });
  expect(reply.references).toEqual([{ type: "task", id: task.id }]);
  expect(task.references).toEqual([
    { type: "message", id: report.id },
    { type: "block", id: block.id },
  ]);

  const records = { workspace, human, agent, channel, project, page, block, report, task };
  expect(JSON.parse(JSON.stringify(records))).toEqual(records);
});
