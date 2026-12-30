import { actorSchema, type Actor } from "#/domain/actor";
import { channelSchema, type Channel } from "#/domain/channel";
import { messageSchema, type Message } from "#/domain/message";
import { pageSchema, type Page } from "#/domain/page";
import { projectSchema, type Project } from "#/domain/project";
import { taskSchema, type Task } from "#/domain/task";
import { threadSchema, type Thread } from "#/domain/thread";
import { workspaceSchema, type Workspace } from "#/domain/workspace";

export type DensityPreviewSample = {
  workspace: Workspace;
  actors: {
    ada: Actor;
    longName: Actor;
    triage: Actor;
  };
  channels: Channel[];
  project: Project;
  page: Page;
  task: Task;
  thread: Thread;
  messages: Message[];
};

const workspace = workspaceSchema.parse({ id: "warped", name: "Warped" });

const ada = actorSchema.parse({ id: "ada", kind: "human", name: "Ada Lovelace" });
const longName = actorSchema.parse({
  id: "alex",
  kind: "human",
  name: "Alexandria Chen-Whitmore, Platform Reliability",
});
const triage = actorSchema.parse({
  id: "triage",
  kind: "agent",
  name: "Triage agent for authentication incidents",
});

const channels = [
  channelSchema.parse({
    id: "development",
    workspaceId: workspace.id,
    name: "development",
  }),
  channelSchema.parse({
    id: "auth-long",
    workspaceId: workspace.id,
    name: "authentication-session-expiry-and-token-refresh",
  }),
  channelSchema.parse({
    id: "design",
    workspaceId: workspace.id,
    name: "design",
  }),
];

const project = projectSchema.parse({
  id: "authentication",
  workspaceId: workspace.id,
  name: "Authentication",
});

const page = pageSchema.parse({
  id: "auth-spec",
  workspaceId: workspace.id,
  projectId: project.id,
  parentPageId: null,
  title: "Authentication spec: session lifetime and refresh window",
  references: [],
});

const report = messageSchema.parse({
  id: "message-report",
  container: { type: "channel", id: "development" },
  authorId: triage.id,
  text: "Sessions expire early. People are signed out after about ten minutes, even though the spec says the refresh window is one hour.",
  createdAt: "2026-01-05T09:00:00Z",
  references: [],
});

const task = taskSchema.parse({
  id: "task-session-expiry",
  projectId: project.id,
  title: "Investigate why authenticated sessions expire before the documented refresh window",
  status: "in_progress",
  assigneeId: triage.id,
  references: [
    { type: "message", id: report.id },
    { type: "page", id: page.id },
  ],
});

const thread = threadSchema.parse({
  id: "thread-session-expiry",
  workspaceId: workspace.id,
  title: "Session expiry",
  anchor: { type: "message", id: report.id },
  references: [{ type: "task", id: task.id }],
});

const messages = [
  report,
  messageSchema.parse({
    id: "message-ada",
    container: { type: "thread", id: thread.id },
    authorId: ada.id,
    text: "Opening a thread on this report and linking the session section of the authentication spec.",
    createdAt: "2026-01-05T09:04:00Z",
    references: [{ type: "page", id: page.id }],
  }),
  messageSchema.parse({
    id: "message-task",
    container: { type: "thread", id: thread.id },
    authorId: ada.id,
    text: "Tracking the investigation in a task so the board and this conversation stay in step.",
    createdAt: "2026-01-05T09:06:00Z",
    references: [{ type: "task", id: task.id }],
  }),
  messageSchema.parse({
    id: "message-long-name",
    container: { type: "thread", id: thread.id },
    authorId: longName.id,
    text: "I can reproduce this on the staging identity provider. The access token still looks valid when the UI drops the session.",
    createdAt: "2026-01-05T09:11:00Z",
    references: [],
  }),
  messageSchema.parse({
    id: "message-agent-followup",
    container: { type: "thread", id: thread.id },
    authorId: triage.id,
    text: "I will compare the token expiry claim with the client timer and post the mismatch here.",
    createdAt: "2026-01-05T09:14:00Z",
    references: [{ type: "task", id: task.id }],
  }),
];

export const densityPreviewSample: DensityPreviewSample = {
  workspace,
  actors: { ada, longName, triage },
  channels,
  project,
  page,
  task,
  thread,
  messages,
};

export function actorById(sample: DensityPreviewSample, actorId: Actor["id"]): Actor {
  const actor = Object.values(sample.actors).find((candidate) => candidate.id === actorId);
  if (!actor) {
    throw new Error(`Unknown actor ${actorId}`);
  }
  return actor;
}
