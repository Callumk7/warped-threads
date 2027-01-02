import { useEffect, useRef, useState } from "react";

import { Button } from "#/components/button";

import { CreateTaskForm } from "./create-task-form";

/** Opens the shared creation form. Cancelling leaves the board unchanged. */
export function AddTaskControl({ onCreate }: { onCreate: (title: string) => void }) {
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
    return (
      <Button ref={trigger} onClick={() => setOpen(true)}>
        Add task
      </Button>
    );
  }

  return (
    <CreateTaskForm
      onCreate={(title) => {
        onCreate(title);
        close();
      }}
      onCancel={close}
    />
  );
}
