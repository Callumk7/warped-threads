import type { Actor } from "#/domain/actor";

import { initialsFromName } from "./initials";

export function Avatar({ actor }: { actor: Actor }) {
  const shape = actor.kind === "agent" ? "avatar avatar-agent" : "avatar avatar-human";

  return (
    <span className={shape} title={actor.name} aria-hidden="true">
      {initialsFromName(actor.name)}
    </span>
  );
}
