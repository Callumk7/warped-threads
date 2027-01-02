import { count, eq } from "@tanstack/react-db";
import type { InitialQueryBuilder } from "@tanstack/react-db";

import type { MessageId, ProjectId, TaskId, ThreadId } from "#/domain/ids";
import type { MessageContainer } from "#/domain/message";

import {
  actorsCollection,
  channelsCollection,
  messagesCollection,
  pagesCollection,
  projectsCollection,
  tasksCollection,
  threadsCollection,
} from "./collections";

// Pass these to `useLiveQuery({ query })` under a `DbProvider` with the workspace store's client.

export const actorsQuery = (q: InitialQueryBuilder) => q.from({ actor: actorsCollection });

export const channelsQuery = (q: InitialQueryBuilder) =>
  q.from({ channel: channelsCollection }).orderBy(({ channel }) => channel.position);

export const projectsQuery = (q: InitialQueryBuilder) =>
  q.from({ project: projectsCollection }).orderBy(({ project }) => project.position);

export const tasksQuery = (q: InitialQueryBuilder) =>
  q.from({ task: tasksCollection }).orderBy(({ task }) => task.position);

export const pagesQuery = (q: InitialQueryBuilder) =>
  q.from({ page: pagesCollection }).orderBy(({ page }) => page.position);

/** One channel's or thread's messages, oldest first. */
export const messagesQuery = (container: MessageContainer) => (q: InitialQueryBuilder) =>
  q
    .from({ message: messagesCollection })
    .where(({ message }) => eq(message.container.type, container.type))
    .where(({ message }) => eq(message.container.id, container.id))
    .orderBy(({ message }) => message.createdAt, { stringSort: "lexical" })
    .orderBy(({ message }) => message.id, { stringSort: "lexical" });

export const messageQuery = (id: MessageId) => (q: InitialQueryBuilder) =>
  q
    .from({ message: messagesCollection })
    .where(({ message }) => eq(message.id, id))
    .findOne();

export const threadsQuery = (q: InitialQueryBuilder) => q.from({ thread: threadsCollection });

export const replyCountsQuery = (q: InitialQueryBuilder) =>
  q
    .from({ reply: messagesCollection })
    .where(({ reply }) => eq(reply.container.type, "thread"))
    .groupBy(({ reply }) => reply.container.id)
    .select(({ reply }) => ({ threadId: reply.container.id, total: count(reply.id) }));

export const threadQuery = (id: ThreadId) => (q: InitialQueryBuilder) =>
  q
    .from({ thread: threadsCollection })
    .where(({ thread }) => eq(thread.id, id))
    .findOne();

export const projectQuery = (id: ProjectId) => (q: InitialQueryBuilder) =>
  q
    .from({ project: projectsCollection })
    .where(({ project }) => eq(project.id, id))
    .findOne();

export const taskQuery = (id: TaskId) => (q: InitialQueryBuilder) =>
  q
    .from({ task: tasksCollection })
    .where(({ task }) => eq(task.id, id))
    .findOne();
