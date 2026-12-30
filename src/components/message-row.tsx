import type { Actor } from "#/domain/actor";
import type { Message } from "#/domain/message";
import type { Task } from "#/domain/task";

import { Avatar } from "./avatar";
import { TaskLink } from "./task-link";

export function MessageRow({
  message,
  author,
  linkedTask,
  selected = false,
  taskSelected = false,
  onSelect,
  onSelectTask,
}: {
  message: Message;
  author: Actor;
  linkedTask?: Task;
  selected?: boolean;
  taskSelected?: boolean;
  onSelect?: (message: Message) => void;
  onSelectTask?: (task: Task) => void;
}) {
  return (
    <article
      className="message-row"
      data-selected={selected ? "true" : undefined}
      aria-current={selected ? "true" : undefined}
    >
      <button
        type="button"
        className="message-row-main"
        onClick={() => onSelect?.(message)}
        aria-pressed={selected}
      >
        <Avatar actor={author} />
        <span className="message-row-body">
          <span className="message-row-meta">
            <span className="message-row-author" title={author.name}>
              {author.name}
            </span>
            <span className="message-row-kind">{author.kind === "agent" ? "Agent" : "Human"}</span>
            <time className="message-row-time" dateTime={message.createdAt}>
              {formatTimestamp(message.createdAt)}
            </time>
          </span>
          <span className="message-row-text">{message.text}</span>
        </span>
      </button>
      {linkedTask ? (
        <div className="message-row-link">
          <TaskLink task={linkedTask} selected={taskSelected} onSelect={onSelectTask} />
        </div>
      ) : null}
    </article>
  );
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: "UTC",
  }).format(date);
}
