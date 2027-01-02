import type { ButtonHTMLAttributes, ReactNode, Ref } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary";
  selected?: boolean;
  children: ReactNode;
  ref?: Ref<HTMLButtonElement>;
};

const variants = {
  primary: "bg-text text-text-inverse enabled:hover:bg-primary-hover",
  secondary: "bg-surface text-text enabled:hover:bg-surface-hover",
};

export function Button({
  variant = "secondary",
  selected = false,
  className = "",
  children,
  type = "button",
  ref,
  ...props
}: ButtonProps) {
  return (
    <button
      ref={ref}
      type={type}
      className={`inline-flex min-h-control cursor-pointer items-center justify-center border border-border-strong px-row-x enabled:active:bg-surface-pressed enabled:active:text-text disabled:cursor-not-allowed disabled:border-border disabled:bg-surface-muted disabled:text-text-muted data-selected:bg-surface-selected data-selected:text-text data-selected:inset-ring data-selected:inset-ring-border-strong ${variants[variant]} ${className}`}
      data-selected={selected ? "true" : undefined}
      {...props}
    >
      {children}
    </button>
  );
}
