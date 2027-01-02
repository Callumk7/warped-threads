import { useLiveQuery } from "@tanstack/react-db";
import type { ReactNode } from "react";

import { Composer } from "#/components/composer";
import { MessageRow, useFocusedMessage } from "#/components/message-row";
import { messagesQuery } from "#/data/workspace/queries";
import type { Actor } from "#/domain/actor";
import type { Message } from "#/domain/message";
import type { Thread } from "#/domain/thread";

export function ThreadView({
  original,
  thread,
  actors,
  focusedMessageId,
  renderLinks,
  renderActions,
  defaultDraft,
  onDraftChange,
  onSend,
}: {
  original: Message;
  thread?: Thread;
  actors: Actor[];
  /** A reply to highlight and focus, such as the one a task was created from. */
  focusedMessageId?: string;
  renderLinks: (message: Message) => ReactNode;
  /** Actions on a reply. The original has its own in the channel. */
  renderActions: (reply: Message) => ReactNode;
  defaultDraft?: string;
  onDraftChange: (draft: string) => void;
  onSend: (text: string) => void;
}) {
  const { data: replies } = useLiveQuery({
    query: (q) => (thread ? messagesQuery({ type: "thread", id: thread.id })(q) : undefined),
  });
  const focused = useFocusedMessage(focusedMessageId);

  function row(message: Message, actions?: ReactNode) {
    const author = actors.find(({ id }) => id === message.authorId);
    const selected = message.id === focusedMessageId;
    return (
      author && (
        <MessageRow
          message={message}
          author={author}
          selected={selected}
          ref={selected ? focused : undefined}
        >
          {renderLinks(message)}
          {actions}
        </MessageRow>
      )
    );
  }

  return (
    <div>
      {row(original)}
      <div role="log" aria-label="Replies">
        <ol>
          {replies?.map((reply) => (
            <li key={reply.id}>{row(reply, renderActions(reply))}</li>
          ))}
        </ol>
      </div>
      <Composer
        placeholder="Reply in thread"
        defaultDraft={defaultDraft}
        onDraftChange={onDraftChange}
        onSend={onSend}
      />
    </div>
  );
}
