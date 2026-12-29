import React from "react";

type Props = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
};

// Ümumi düymə: 3 ölçü, hover/focus/disabled/loading halları globals.css-dədir
export default function Button({ variant = "primary", size = "md", loading = false, className = "", disabled, children, ...rest }: Props) {
  const cls = ["btn", variant !== "primary" && `btn-${variant}`, size !== "md" && `btn-${size}`, loading && "btn-spin", className].filter(Boolean).join(" ");
  return (
    <button type="button" {...rest} className={cls} disabled={disabled || loading} aria-busy={loading || undefined}>
      {children}
    </button>
  );
}
