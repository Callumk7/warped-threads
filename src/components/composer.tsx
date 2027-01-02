import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { Button } from "./button";

export function Composer({
  placeholder,
  defaultDraft = "",
  onDraftChange,
  onSend,
}: {
  placeholder: string;
  /** Text to start from, for a caller that keeps drafts while the composer is unmounted. */
  defaultDraft?: string;
  onDraftChange?: (draft: string) => void;
  onSend: (text: string) => void;
}) {
  const id = useId();
  const hintId = `${id}-hint`;
  const actions = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState(defaultDraft);
  const canSend = draft.trim().length > 0;

  function updateDraft(text: string) {
    setDraft(text);
    onDraftChange?.(text);
  }

  function send() {
    const text = draft.trim();
    if (!text) {
      return;
    }
    onSend(text);
    updateDraft("");
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send();
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send();
    }
  }

  return (
    <form className="grid gap-stack pt-stack text-ui" onSubmit={onSubmit}>
      <label className="text-ui-sm font-[650] text-text-muted" htmlFor={id}>
        Message
      </label>
      <textarea
        id={id}
        aria-describedby={hintId}
        className="field-sizing-content max-h-[min(calc(var(--control-height)*6),40dvh)] min-h-[calc(var(--control-height)*2)] w-full resize-none border border-border bg-surface px-row-x py-row-y placeholder:text-text-muted hover:border-border-strong active:bg-surface-muted"
        rows={2}
        value={draft}
        placeholder={placeholder}
        onChange={(event) => {
          updateDraft(event.target.value);
          // In a scrolling panel, a growing textarea would push Send out of view.
          actions.current?.scrollIntoView({ block: "nearest" });
        }}
        onKeyDown={onKeyDown}
      />
      <div
        ref={actions}
        className="flex scroll-mb-row-y flex-wrap items-center justify-between gap-stack"
      >
        <p id={hintId} className="text-ui-sm text-text-muted">
          Enter to send, Shift+Enter for a new line
        </p>
        <Button type="submit" variant="primary" className="ml-auto" disabled={!canSend}>
          Send
        </Button>
      </div>
    </form>
  );
}
