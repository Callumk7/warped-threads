import type { Task, TaskStatus } from "#/domain/task";

const statusLabel: Record<TaskStatus, string> = {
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
      className="task-link"
      data-selected={selected ? "true" : undefined}
      aria-pressed={selected}
      title={task.title}
      onClick={() => onSelect?.(task)}
    >
      <span className="task-link-kicker">Task · {statusLabel[task.status]}</span>
      <span className="task-link-title">{task.title}</span>
    </button>
  );
}
