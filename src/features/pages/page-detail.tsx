import type { ReactNode } from "react";

import type { ResourceRef } from "#/domain/resource-ref";
import type { Task } from "#/domain/task";

export function PageDetail({
  sections,
  linkedTasks,
  renderReference,
}: {
  sections: { heading: string; text: string }[];
  linkedTasks: Task[];
  renderReference: (reference: ResourceRef) => ReactNode;
}) {
  return (
    <>
      {sections.map(({ heading, text }) => (
        <section key={heading} className="grid gap-1">
          <h3 className="font-[650]">{heading}</h3>
          <p>{text}</p>
        </section>
      ))}
      {linkedTasks.length > 0 ? (
        <section className="grid gap-1">
          <h3 className="font-[650]">Linked from</h3>
          {linkedTasks.map(({ id }) => renderReference({ type: "task", id }))}
        </section>
      ) : null}
    </>
  );
}
