import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { Button } from "#/components/button";

/** Title-only form. Callers supply the project and any source, so a board or a message can reuse it. */
export function CreateTaskForm({
  defaultTitle = "",
  submitLabel = "Add task",
  onCreate,
  onCancel,
}: {
  defaultTitle?: string;
  submitLabel?: string;
  onCreate: (title: string) => void;
  onCancel?: () => void;
}) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(defaultTitle);
  const canCreate = title.trim().length > 0;

  useEffect(() => input.current?.focus(), []);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = title.trim();
    if (!next) return;
    onCreate(next);
    setTitle("");
  }

  return (
    <form className="grid gap-stack text-ui" onSubmit={onSubmit}>
      <label className="text-ui-sm font-[650] text-text-muted" htmlFor={id}>
        Title
      </label>
      <input
        id={id}
        ref={input}
        className="min-h-control w-full border border-border bg-surface px-row-x py-row-y placeholder:text-text-muted hover:border-border-strong active:bg-surface-muted"
        value={title}
        placeholder="Task title"
        autoComplete="off"
        onChange={(event) => setTitle(event.target.value)}
      />
      <div className="flex flex-wrap justify-end gap-stack">
        {onCancel ? (
          <Button type="button" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" variant="primary" disabled={!canCreate}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
