import { useLayoutEffect, useRef } from "react";
import type { ReactNode, Ref } from "react";

import { Composer } from "#/components/composer";
import { MessageRow, useFocusedMessage } from "#/components/message-row";
import type { Actor } from "#/domain/actor";
import type { Channel } from "#/domain/channel";
import type { Message } from "#/domain/message";

export function ChannelView({
  channel,
  messages,
  actors,
  headingRef,
  focusedMessageId,
  renderLinks,
  renderActions,
  panelOpen,
  defaultDraft,
  onDraftChange,
  onSend,
}: {
  channel: Channel;
  messages: Message[];
  actors: Actor[];
  headingRef?: Ref<HTMLHeadingElement>;
  /** Highlighted and focused, such as the message a task was created from. */
  focusedMessageId?: string;
  /** The resources linked to a message. */
  renderLinks: (message: Message) => ReactNode;
  /** Call `onOpen` before opening the message's thread, so closing it restores the channel. */
  renderActions: (message: Message, onOpen: () => void) => ReactNode;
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
  // Once the user moves the channel themselves, closing the panel leaves it where they put it.
  // Scroll events can't tell that apart from the reflow, so this listens for the input instead.
  function forgetScroll() {
    savedScroll.current = null;
  }

  useLayoutEffect(() => {
    if (!panelOpen && timeline.current && savedScroll.current !== null) {
      timeline.current.scrollTop = savedScroll.current;
      savedScroll.current = null;
    }
  }, [panelOpen]);

  // Focuses after the layout effect, so a restored scroll position doesn't move it away again.
  const focused = useFocusedMessage(focusedMessageId);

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
        onWheel={forgetScroll}
        onTouchMove={forgetScroll}
        onPointerDown={(event) => {
          // The scrollbar belongs to the timeline itself; messages and links are inside it.
          if (event.target === event.currentTarget) forgetScroll();
        }}
        onKeyDown={(event) => {
          // Enter only follows links. Other keys can scroll, including Tab by moving focus.
          if (event.key !== "Enter") forgetScroll();
        }}
        className="flex min-h-0 flex-1 flex-col-reverse overflow-auto focus-visible:-outline-offset-2"
      >
        <ol className="mx-auto mb-auto w-full max-w-4xl">
          {messages.map((message) => {
            const author = actors.find(({ id }) => id === message.authorId);
            return author ? (
              <li key={message.id}>
                <MessageRow
                  message={message}
                  author={author}
                  selected={message.id === focusedMessageId}
                  ref={message.id === focusedMessageId ? focused : undefined}
                >
                  {renderLinks(message)}
                  {renderActions(message, rememberScroll)}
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
              forgetScroll();
              // Zero is the bottom of a reversed column. The browser then keeps it there.
              if (timeline.current) timeline.current.scrollTop = 0;
            }}
          />
        </div>
      </div>
    </main>
  );
}
