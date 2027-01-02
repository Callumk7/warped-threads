import { useLiveQuery } from "@tanstack/react-db";
import type { ReactNode } from "react";

import { Composer } from "#/components/composer";
import { MessageRow } from "#/components/message-row";
import { messagesQuery } from "#/data/workspace/queries";
import type { Actor } from "#/domain/actor";
import type { Message } from "#/domain/message";
import type { ResourceRef } from "#/domain/resource-ref";
import type { Thread } from "#/domain/thread";

export function ThreadView({
  original,
  thread,
  actors,
  renderReference,
  defaultDraft,
  onDraftChange,
  onSend,
}: {
  original: Message;
  thread?: Thread;
  actors: Actor[];
  renderReference: (reference: ResourceRef) => ReactNode;
  defaultDraft?: string;
  onDraftChange: (draft: string) => void;
  onSend: (text: string) => void;
}) {
  const { data: replies } = useLiveQuery({
    query: (q) => (thread ? messagesQuery({ type: "thread", id: thread.id })(q) : undefined),
  });

  function row(message: Message) {
    const author = actors.find(({ id }) => id === message.authorId);
    return (
      author && (
        <MessageRow message={message} author={author}>
          {message.references.map(renderReference)}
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
            <li key={reply.id}>{row(reply)}</li>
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
