import type { ReactNode } from "react";

import { taskStatusLabels } from "#/components/task-link";
import type { Actor } from "#/domain/actor";
import type { Message } from "#/domain/message";
import type { Project } from "#/domain/project";
import type { ResourceRef } from "#/domain/resource-ref";
import type { Task } from "#/domain/task";

export function TaskDetail({
  task,
  project,
  assignee,
  source,
  renderReference,
}: {
  task: Task;
  project: Project;
  assignee?: Actor;
  /** The message the task was created from. */
  source?: { message: Message; author: Actor; channelName: string };
  renderReference: (reference: ResourceRef) => ReactNode;
}) {
  const pages = task.references.filter(({ type }) => type === "page");

  return (
    <>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-row-x gap-y-1 *:[dt]:text-text-muted">
        <dt>Status</dt>
        <dd>{taskStatusLabels[task.status]}</dd>
        <dt>Assignee</dt>
        <dd>{assignee?.name ?? "Unassigned"}</dd>
        <dt>Project</dt>
        <dd>{project.name}</dd>
      </dl>
      {source ? (
        <section className="grid gap-1">
          <h3 className="font-[650]">Created from</h3>
          <blockquote className="border-l-3 border-border pl-row-x">
            <p>{source.message.text}</p>
            <footer className="text-ui-sm text-text-muted">
              {source.author.name} in #{source.channelName}
            </footer>
          </blockquote>
        </section>
      ) : null}
      {pages.length > 0 ? (
        <section className="grid gap-1">
          <h3 className="font-[650]">Linked pages</h3>
          {pages.map(renderReference)}
        </section>
      ) : null}
    </>
  );
}
