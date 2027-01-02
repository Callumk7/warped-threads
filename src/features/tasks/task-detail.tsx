import type { ReactNode } from "react";

import { Button } from "#/components/button";
import { taskStatusLabels } from "#/components/task-link";
import type { Actor } from "#/domain/actor";
import type { Message } from "#/domain/message";
import type { Project } from "#/domain/project";
import type { ResourceRef } from "#/domain/resource-ref";
import { taskStatusSchema } from "#/domain/task";
import type { Task, TaskStatus } from "#/domain/task";

export function TaskDetail({
  task,
  project,
  assignee,
  source,
  renderReference,
  onStatusChange,
}: {
  task: Task;
  project: Project;
  assignee?: Actor;
  /** The message the task was created from, where it is, and a link back to it. */
  source?: { message: Message; author: Actor; place: string; link: ReactNode };
  renderReference: (reference: ResourceRef) => ReactNode;
  onStatusChange: (status: TaskStatus) => void;
}) {
  const pages = task.references.filter(({ type }) => type === "page");

  return (
    <>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-row-x gap-y-1 *:[dt]:text-text-muted">
        <dt className="col-span-2">Status</dt>
        <dd className="col-span-2">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Status">
            {taskStatusSchema.options.map((status) => (
              <Button
                key={status}
                selected={task.status === status}
                aria-pressed={task.status === status}
                onClick={() => onStatusChange(status)}
              >
                {taskStatusLabels[status]}
              </Button>
            ))}
          </div>
        </dd>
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
              {source.author.name} in {source.place}
            </footer>
          </blockquote>
          {source.link}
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
