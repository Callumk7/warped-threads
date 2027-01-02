import { linkOptions } from "@tanstack/react-router";
import { prototypeResources } from "#/data/workspace-prototype";
import type { PrototypeResource } from "#/data/workspace-prototype";

const { channel, thread, task } = prototypeResources;

export function validatePrototypeSearch(search: Record<string, unknown>) {
  // Router merges validation results with raw search. Explicitly clear invalid
  // fields so malformed or ambiguous requests cannot open the detail slot.
  return {
    thread: search.thread === thread.id && search.task === undefined ? thread.id : undefined,
    task: search.task === task.id && search.thread === undefined ? task.id : undefined,
  };
}

export function resourceLink(resource: PrototypeResource) {
  return linkOptions({
    to: "/dev/workspace/$kind/$resourceId",
    params: { kind: resource.kind, resourceId: resource.id },
    search: { thread: undefined, task: undefined },
  });
}

export function panelLink(resource: typeof thread | typeof task) {
  return linkOptions({
    ...resourceLink(channel),
    search: validatePrototypeSearch(
      resource.kind === "threads" ? { thread: resource.id } : { task: resource.id },
    ),
    resetScroll: false,
  });
}
