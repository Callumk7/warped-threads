import type { ButtonHTMLAttributes, ReactNode } from "react";

type NavRowProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label: string;
  selected?: boolean;
  meta?: ReactNode;
};

export function NavRow({ label, selected = false, meta, className, ...props }: NavRowProps) {
  const classes = ["nav-row", className].filter(Boolean).join(" ");

  return (
    <button
      type="button"
      className={classes}
      aria-current={selected ? "page" : undefined}
      data-selected={selected ? "true" : undefined}
      title={label}
      {...props}
    >
      <span className="nav-row-label">{label}</span>
      {meta ? <span className="nav-row-meta">{meta}</span> : null}
    </button>
  );
}
