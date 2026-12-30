import type { Actor } from "#/domain/actor";

import { initialsFromName } from "./initials";

export function Avatar({ actor }: { actor: Actor }) {
  // Shape tells agents and people apart without colour.
  const shape = actor.kind === "agent" ? "rounded-[0.2rem]" : "rounded-full";

  return (
    <span
      className={`inline-flex size-avatar shrink-0 items-center justify-center border border-border-strong bg-surface-muted text-ui-xs font-[650] tracking-[0.02em] ${shape}`}
      title={actor.name}
      aria-hidden="true"
    >
      {initialsFromName(actor.name)}
    </span>
  );
}
