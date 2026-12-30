import type { Task, TaskStatus } from "#/domain/task";

import { ResourceCard, resourceCardClass } from "./resource-link";

export const taskStatusLabels: Record<TaskStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

export function TaskLink({
  task,
  selected = false,
  onSelect,
}: {
  task: Task;
  selected?: boolean;
  onSelect?: (task: Task) => void;
}) {
  return (
    <button
      type="button"
      className={resourceCardClass}
      data-selected={selected ? "true" : undefined}
      aria-pressed={selected}
      title={task.title}
      onClick={() => onSelect?.(task)}
    >
      <ResourceCard kicker={`Task · ${taskStatusLabels[task.status]}`} label={task.title} />
    </button>
  );
}
