import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";

import { Button } from "#/components/button";

export const fieldClass =
  "min-h-control w-full border border-border bg-surface px-row-x py-row-y placeholder:text-text-muted hover:border-border-strong active:bg-surface-muted";

/**
 * Title form. Callers supply the project and any source, so a board or a message can reuse it.
 * `fields` go above the title, such as a project picker whose value the caller keeps.
 */
export function CreateTaskForm({
  defaultTitle = "",
  submitLabel = "Add task",
  fields,
  onCreate,
  onCancel,
}: {
  defaultTitle?: string;
  submitLabel?: string;
  fields?: ReactNode;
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
    <form className="grid w-full gap-stack text-ui" onSubmit={onSubmit}>
      {fields}
      <label className="text-ui-sm font-[650] text-text-muted" htmlFor={id}>
        Title
      </label>
      <input
        id={id}
        ref={input}
        className={fieldClass}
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
