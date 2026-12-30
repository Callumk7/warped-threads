// Private fixtures for the ENG-108 navigation spike, not workspace domain models.
export const prototypeResources = {
  channel: {
    kind: "channels",
    id: "development",
    label: "#development",
    summary: "A fixture channel for testing cross-resource navigation.",
  },
  thread: {
    kind: "threads",
    id: "auth-report",
    label: "Authentication report",
    summary: "A thread on the sign-in report in #development.",
  },
  task: {
    kind: "tasks",
    id: "auth-fix",
    label: "Investigate sign-in failure",
    summary: "One fixture task, rendered identically here and in the full workspace view.",
  },
  page: {
    kind: "pages",
    id: "auth-spec",
    label: "Authentication spec",
    summary: "A placeholder reference page linked from the task.",
  },
} as const;

export type PrototypeResource = (typeof prototypeResources)[keyof typeof prototypeResources];

export function getPrototypeResource(kind: string, id: string) {
  return Object.values(prototypeResources).find(
    (resource) => resource.kind === kind && resource.id === id,
  );
}
