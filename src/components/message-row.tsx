import { Children, useEffect, useRef } from "react";
import type { ReactNode, Ref } from "react";

import type { Actor } from "#/domain/actor";
import type { Message } from "#/domain/message";

import { Avatar } from "./avatar";

/**
 * A ref for the row of the message with `id`, which is focused once when it appears. It waits for
 * rows that load after the view, and gives focus again only when `id` changes.
 */
export function useFocusedMessage(id: string | undefined) {
  const row = useRef<HTMLElement>(null);
  const focusedId = useRef<string>(undefined);
  useEffect(() => {
    if (!id) focusedId.current = undefined;
    if (!row.current || focusedId.current === id) return;
    focusedId.current = id;
    row.current.focus();
  });
  return row;
}

const mainClass =
  "grid w-full grid-cols-[auto_minmax(0,1fr)] gap-stack px-row-x py-row-y text-left";

/**
 * Children are links shown under the message, such as its resources and replies. Without
 * `onSelect`, the row isn't a control. A `selected` row can take focus from a script.
 */
export function MessageRow({
  message,
  author,
  selected = false,
  onSelect,
  children,
  ref,
}: {
  message: Message;
  author: Actor;
  selected?: boolean;
  onSelect?: (message: Message) => void;
  children?: ReactNode;
  ref?: Ref<HTMLElement>;
}) {
  const content = (
    <>
      <Avatar actor={author} />
      <span className="grid gap-[0.15rem]">
        <span className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-x-2 gap-y-[0.15rem]">
          <span className="truncate font-[650] spacious:whitespace-normal" title={author.name}>
            {author.name}
          </span>
          <span className="text-ui-sm text-text-muted">
            {author.kind === "agent" ? "Agent" : "Human"}
          </span>
          <time className="text-ui-sm text-text-muted" dateTime={message.createdAt}>
            {formatTimestamp(message.createdAt)}
          </time>
        </span>
        <span className="wrap-anywhere whitespace-pre-wrap">{message.text}</span>
      </span>
    </>
  );

  return (
    <article
      ref={ref}
      tabIndex={selected ? -1 : undefined}
      className="grid gap-stack border-b border-border py-row-y text-ui focus-visible:-outline-offset-2 aria-[current=true]:bg-surface-selected"
      aria-current={selected ? "true" : undefined}
    >
      {onSelect ? (
        <button
          type="button"
          className={`${mainClass} cursor-pointer hover:bg-surface-hover active:bg-surface-pressed`}
          onClick={() => onSelect(message)}
          aria-pressed={selected}
        >
          {content}
        </button>
      ) : (
        <div className={mainClass}>{content}</div>
      )}
      {Children.count(children) > 0 ? (
        <div className="grid gap-stack pr-row-x pb-row-y pl-[calc(var(--avatar-size)+var(--space-stack)+var(--space-row-x))]">
          {children}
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
