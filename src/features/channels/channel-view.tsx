import { useLayoutEffect, useRef } from "react";
import type { ReactNode, Ref } from "react";

import { Composer } from "#/components/composer";
import { MessageRow } from "#/components/message-row";
import type { Actor } from "#/domain/actor";
import type { Channel } from "#/domain/channel";
import type { Message } from "#/domain/message";
import type { ResourceRef } from "#/domain/resource-ref";

export function ChannelView({
  channel,
  messages,
  actors,
  headingRef,
  renderReference,
  renderReplyLink,
  panelOpen,
  defaultDraft,
  onDraftChange,
  onSend,
}: {
  channel: Channel;
  messages: Message[];
  actors: Actor[];
  headingRef?: Ref<HTMLHeadingElement>;
  renderReference: (reference: ResourceRef) => ReactNode;
  renderReplyLink: (message: Message, onOpen: () => void) => ReactNode;
  panelOpen: boolean;
  defaultDraft?: string;
  onDraftChange?: (draft: string) => void;
  onSend: (text: string) => void;
}) {
  const timeline = useRef<HTMLDivElement>(null);
  // The split panel reflows messages. Browser scroll anchoring alone doesn't always
  // undo the offset when the channel widens again (especially in a reversed column).
  const savedScroll = useRef<number | null>(null);
  function rememberScroll() {
    if (!panelOpen && timeline.current) savedScroll.current = timeline.current.scrollTop;
  }

  useLayoutEffect(() => {
    if (!panelOpen && timeline.current && savedScroll.current !== null) {
      timeline.current.scrollTop = savedScroll.current;
      savedScroll.current = null;
    }
  }, [panelOpen]);

  const headingId = `channel-${channel.id}`;

  return (
    <main aria-labelledby={headingId} className="flex h-full flex-col">
      <h1
        id={headingId}
        ref={headingRef}
        tabIndex={-1}
        className="border-b border-border px-row-x py-row-y text-ui-lg font-bold wrap-anywhere focus-visible:-outline-offset-2"
      >
        #{channel.name}
      </h1>
      {/* A reversed column starts at the newest message without a script, including in server HTML. */}
      <div
        ref={timeline}
        role="log"
        aria-label={`Messages in #${channel.name}`}
        tabIndex={0}
        className="flex min-h-0 flex-1 flex-col-reverse overflow-auto focus-visible:-outline-offset-2"
      >
        <ol className="mx-auto mb-auto w-full max-w-4xl">
          {messages.map((message) => {
            const author = actors.find(({ id }) => id === message.authorId);
            return author ? (
              <li key={message.id}>
                <MessageRow message={message} author={author}>
                  {message.references.map(renderReference)}
                  {renderReplyLink(message, rememberScroll)}
                </MessageRow>
              </li>
            ) : null;
          })}
        </ol>
      </div>
      <div className="border-t border-border px-row-x pb-row-y">
        <div className="mx-auto max-w-4xl">
          <Composer
            placeholder={`Message #${channel.name}`}
            defaultDraft={defaultDraft}
            onDraftChange={onDraftChange}
            onSend={(text) => {
              onSend(text);
              // Zero is the bottom of a reversed column. The browser then keeps it there.
              if (timeline.current) timeline.current.scrollTop = 0;
            }}
          />
        </div>
      </div>
    </main>
  );
}
