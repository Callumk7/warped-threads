import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary";
  selected?: boolean;
  children: ReactNode;
};

export function Button({
  variant = "secondary",
  selected = false,
  className,
  children,
  type = "button",
  ...props
}: ButtonProps) {
  const classes = ["ui-button", `ui-button-${variant}`, className].filter(Boolean).join(" ");

  return (
    <button
      type={type}
      className={classes}
      data-selected={selected ? "true" : undefined}
      {...props}
    >
      {children}
    </button>
  );
}
