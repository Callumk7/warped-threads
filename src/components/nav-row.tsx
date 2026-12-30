import { createLink } from "@tanstack/react-router";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode, Ref } from "react";

type RowProps = {
  label: string;
  selected?: boolean;
  meta?: ReactNode;
};

const rowClass =
  "flex min-h-control w-full min-w-0 cursor-pointer items-center justify-between gap-stack border-l-3 border-transparent px-row-x py-row-y text-left hover:bg-surface-hover focus-visible:-outline-offset-2 active:bg-surface-pressed aria-[current=page]:border-border-strong aria-[current=page]:bg-surface-selected aria-[current=page]:font-[650]";

function RowContent({ label, meta }: Pick<RowProps, "label" | "meta">) {
  return (
    <>
      <span className="min-w-0 truncate spacious:wrap-anywhere spacious:whitespace-normal">
        {label}
      </span>
      {meta ? <span className="shrink-0 text-ui-sm text-text-muted">{meta}</span> : null}
    </>
  );
}

export function NavRow({
  label,
  selected = false,
  meta,
  ...props
}: Omit<ButtonHTMLAttributes<HTMLButtonElement>, "className"> & RowProps) {
  return (
    <button
      type="button"
      aria-current={selected ? "page" : undefined}
      title={label}
      {...props}
      className={rowClass}
    >
      <RowContent label={label} meta={meta} />
    </button>
  );
}

/**
 * The same row as a router link. The caller decides `selected`: rows that differ only in search
 * parameters can't rely on the router's own active state.
 */
export const NavLink = createLink(function NavAnchor({
  label,
  selected = false,
  meta,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & RowProps & { ref?: Ref<HTMLAnchorElement> }) {
  return (
    <a title={label} {...props} className={rowClass} aria-current={selected ? "page" : undefined}>
      <RowContent label={label} meta={meta} />
    </a>
  );
});
