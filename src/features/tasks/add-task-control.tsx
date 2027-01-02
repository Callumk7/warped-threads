import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

import { Button } from "#/components/button";

import { CreateTaskForm } from "./create-task-form";

/**
 * Opens the shared creation form. Cancelling changes nothing. `link` shows the trigger as a text
 * action, for places such as a message where a full button is too heavy.
 */
export function AddTaskControl({
  label = "Add task",
  link = false,
  defaultTitle,
  fields,
  onCreate,
}: {
  label?: string;
  link?: boolean;
  defaultTitle?: string;
  fields?: ReactNode;
  onCreate: (title: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (open || !restoreFocus.current) return;
    restoreFocus.current = false;
    trigger.current?.focus();
  }, [open]);

  function close() {
    restoreFocus.current = true;
    setOpen(false);
  }

  if (!open) {
    return link ? (
      <button
        ref={trigger}
        type="button"
        className="w-fit cursor-pointer text-ui-sm font-[650] underline"
        onClick={() => setOpen(true)}
      >
        {label}
      </button>
    ) : (
      <Button ref={trigger} onClick={() => setOpen(true)}>
        {label}
      </Button>
    );
  }

  return (
    <CreateTaskForm
      defaultTitle={defaultTitle}
      submitLabel={label}
      fields={fields}
      onCreate={(title) => {
        onCreate(title);
        close();
      }}
      onCancel={close}
    />
  );
}
