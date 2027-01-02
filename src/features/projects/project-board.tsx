import type { ReactNode, Ref } from "react";

import type { Project } from "#/domain/project";
import type { Task, TaskStatus } from "#/domain/task";

const columns = [
  { status: "todo", label: "Todo" },
  { status: "in_progress", label: "In progress" },
  { status: "done", label: "Done" },
] satisfies { status: TaskStatus; label: string }[];

export function ProjectBoard({
  project,
  tasks,
  headingRef,
  renderTask,
  addTask,
}: {
  project: Project;
  tasks: Task[];
  headingRef?: Ref<HTMLHeadingElement>;
  renderTask: (task: Task) => ReactNode;
  addTask?: ReactNode;
}) {
  const projectTasks = tasks.filter((task) => task.projectId === project.id);

  return (
    <main aria-labelledby="project-heading" className="flex h-full flex-col">
      <h1
        id="project-heading"
        ref={headingRef}
        tabIndex={-1}
        className="border-b border-border px-row-x py-row-y text-ui-lg font-bold wrap-anywhere focus-visible:-outline-offset-2"
      >
        {project.name}
      </h1>
      <div className="grid min-h-0 flex-1 grid-cols-[repeat(3,minmax(14rem,1fr))] divide-x divide-border overflow-auto">
        {columns.map(({ status, label }) => (
          <section key={status} aria-labelledby={status} className="px-row-x py-row-y">
            <h2 id={status} className="mb-stack font-[650]">
              {label}
            </h2>
            <ul className="grid gap-stack">
              {projectTasks
                .filter((task) => task.status === status)
                .map((task) => (
                  <li key={task.id}>{renderTask(task)}</li>
                ))}
            </ul>
            {status === "todo" && addTask ? <div className="mt-stack">{addTask}</div> : null}
          </section>
        ))}
      </div>
    </main>
  );
}
