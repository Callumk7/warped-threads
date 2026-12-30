import type { Actor } from "#/domain/actor";
import { messageSchema, type Message } from "#/domain/message";
import { pageSchema, type Page } from "#/domain/page";
import type { ResourceRef } from "#/domain/resource-ref";
import { taskSchema, type Task } from "#/domain/task";

import { densityPreviewSample } from "./density-preview-sample";

// Extends the density preview's records, so both describe the same incident.
const {
  workspace,
  actors,
  channels,
  project,
  page: authSpec,
  task: expiryTask,
  thread: reportThread,
} = densityPreviewSample;
const { ada, longName: alex, triage } = actors;
const [report, ...reportReplies] = densityPreviewSample.messages;

const warningPage = pageSchema.parse({
  id: "expiry-warning",
  workspaceId: workspace.id,
  projectId: project.id,
  parentPageId: authSpec.id,
  title: "Session expiry warning",
  references: [],
});

const warningTask = taskSchema.parse({
  id: "task-expiry-warning",
  projectId: project.id,
  title: "Warn people before their session expires",
  status: "todo",
  assigneeId: ada.id,
  references: [
    { type: "message", id: "design-ada-proposal" },
    { type: "page", id: warningPage.id },
  ],
});

const testTask = taskSchema.parse({
  id: "task-refresh-test",
  projectId: project.id,
  title: "Cover the one-hour refresh window with a test",
  status: "done",
  assigneeId: alex.id,
  references: [{ type: "page", id: authSpec.id }],
});

function message(
  channelId: string,
  id: string,
  authorId: Actor["id"],
  createdAt: string,
  text: string,
  references: { type: ResourceRef["type"]; id: string }[] = [],
): Message {
  return messageSchema.parse({
    id,
    container: { type: "channel", id: channelId },
    authorId,
    createdAt,
    text,
    references,
  });
}

const messages: Message[] = [
  message(
    "development",
    "dev-alex-deploy",
    alex.id,
    "2026-01-05T08:32:00Z",
    "The identity provider upgrade is live on staging. Shout if sign-in behaves differently from Friday.",
  ),
  report,
  message(
    "development",
    "dev-ada-task",
    ada.id,
    "2026-01-05T09:06:00Z",
    "Thanks. I've opened a task for this. The refresh window is defined in the authentication spec.",
    [
      { type: "task", id: expiryTask.id },
      { type: "page", id: authSpec.id },
    ],
  ),
  message(
    "development",
    "dev-alex-repro",
    alex.id,
    "2026-01-05T09:11:00Z",
    "I can reproduce it on staging. The access token is still valid when the app drops the session.",
  ),
  message(
    "development",
    "dev-triage-cause",
    triage.id,
    "2026-01-05T09:38:00Z",
    "The client timer reads the token lifetime in minutes, but the upgraded provider returns seconds. Sessions end after ten minutes instead of sixty.",
    [{ type: "task", id: expiryTask.id }],
  ),
  message(
    "development",
    "dev-alex-test",
    alex.id,
    "2026-01-05T10:20:00Z",
    "Good find. I've added a test for the full window so a unit change fails the build next time.",
    [{ type: "task", id: testTask.id }],
  ),
  message(
    "development",
    "dev-ada-next",
    ada.id,
    "2026-01-05T10:24:00Z",
    "Great. Let's leave the fix on staging until tomorrow, then release it.",
  ),
  message(
    "auth-long",
    "auth-triage-summary",
    triage.id,
    "2026-01-05T09:40:00Z",
    "Summary so far: 14 people were signed out early this morning. No failed sign-ins and no sign of token misuse.",
  ),
  message(
    "auth-long",
    "auth-alex-scope",
    alex.id,
    "2026-01-05T09:52:00Z",
    "Production still runs the old provider version, so this only affects staging.",
    [{ type: "page", id: authSpec.id }],
  ),
  message(
    "design",
    "design-ada-proposal",
    ada.id,
    "2026-01-05T11:02:00Z",
    "Even when expiry works, people lose what they were typing. Could we warn them a few minutes before?",
    [{ type: "task", id: warningTask.id }],
  ),
  message(
    "design",
    "design-alex-copy",
    alex.id,
    "2026-01-05T11:15:00Z",
    "Yes. I've drafted the wording and the timing. It should not take focus away from the composer.",
    [{ type: "page", id: warningPage.id }],
  ),
  ...reportReplies,
];

/** Page text as plain sections until an editor format is chosen. */
const pageSections = new Map<Page["id"], { heading: string; text: string }[]>([
  [
    authSpec.id,
    [
      {
        heading: "Session lifetime",
        text: "A session stays active for one hour after the last refresh. The provider reports the token lifetime in seconds.",
      },
      {
        heading: "Refresh window",
        text: "Refresh in the background during the last ten minutes. If a refresh fails, retry once before asking the person to sign in.",
      },
      {
        heading: "After expiry",
        text: "Ask the person to sign in again, then return them to the page they were on with any drafts intact.",
      },
    ],
  ],
  [
    warningPage.id,
    [
      {
        heading: "When it appears",
        text: "Five minutes before the session ends, and only if a background refresh has already failed.",
      },
      {
        heading: "Wording",
        text: "“You'll be signed out in five minutes. Your drafts are saved.” Offer one action: Stay signed in.",
      },
    ],
  ],
]);

export const workspaceSample = {
  workspace,
  viewer: ada,
  actors: Object.values(actors) as Actor[],
  channels,
  project,
  tasks: [expiryTask, warningTask, testTask] as Task[],
  pages: [authSpec, warningPage] as Page[],
  pageSections,
  threads: [reportThread],
  messages,
};
