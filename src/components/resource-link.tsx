import { createLink } from "@tanstack/react-router";
import type { AnchorHTMLAttributes, Ref } from "react";

type ResourceCardProps = { kicker: string; label: string };

export const resourceCardClass =
  "grid w-full cursor-pointer gap-[0.15rem] border border-border bg-surface px-row-x py-row-y text-left hover:bg-surface-hover active:bg-surface-pressed data-selected:border-border-strong data-selected:bg-surface-selected data-selected:shadow-[inset_3px_0_0_var(--color-border-strong)]";

export function ResourceCard({ kicker, label }: ResourceCardProps) {
  return (
    <>
      <span className="text-ui-sm text-text-muted">{kicker}</span>
      <span className="font-[650] wrap-anywhere">{label}</span>
    </>
  );
}

/** A linked resource in a conversation or detail view. `selected` marks the one that is open. */
export const ResourceLink = createLink(function ResourceAnchor({
  kicker,
  label,
  selected = false,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> &
  ResourceCardProps & { selected?: boolean; ref?: Ref<HTMLAnchorElement> }) {
  return (
    <a
      {...props}
      className={resourceCardClass}
      aria-current={selected ? "true" : undefined}
      data-selected={selected ? "true" : undefined}
    >
      <ResourceCard kicker={kicker} label={label} />
    </a>
  );
});
