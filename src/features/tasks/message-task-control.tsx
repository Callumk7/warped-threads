import { useId, useState } from "react";

import type { ProjectId } from "#/domain/ids";
import type { Message } from "#/domain/message";
import type { Project } from "#/domain/project";

import { AddTaskControl } from "./add-task-control";
import { fieldClass } from "./create-task-form";

const maxTitleLength = 80;

/** The message's first line, shortened at a word so it reads as a title. */
function titleFromMessage(text: string): string {
  const line = text.trim().split("\n")[0].trim();
  if (line.length <= maxTitleLength) return line;
  const cut = line.slice(0, maxTitleLength);
  const space = cut.lastIndexOf(" ");
  return `${(space > 0 ? cut.slice(0, space) : cut).replace(/[\s,.;:]+$/, "")}…`;
}

/** Creates a task in a chosen project from a message, which the task then links back to. */
export function MessageTaskControl({
  message,
  projects,
  onCreate,
}: {
  message: Message;
  projects: Project[];
  onCreate: (task: { projectId: ProjectId; title: string }) => void;
}) {
  const id = useId();
  const [projectId, setProjectId] = useState(projects[0]?.id);
  if (!projectId) return null;

  return (
    <AddTaskControl
      label="Create task"
      link
      defaultTitle={titleFromMessage(message.text)}
      fields={
        <>
          <label className="text-ui-sm font-[650] text-text-muted" htmlFor={id}>
            Project
          </label>
          <select
            id={id}
            className={fieldClass}
            value={projectId}
            onChange={(event) =>
              setProjectId(projects.find(({ id }) => id === event.target.value)?.id ?? projectId)
            }
          >
            {projects.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </>
      }
      onCreate={(title) => onCreate({ projectId, title })}
    />
  );
}
