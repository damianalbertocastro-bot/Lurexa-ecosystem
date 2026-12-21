import React from "react";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "destructive" | "unstyled";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
}

const CUSTOM_SOLID_BG_PATTERN =
  /\bbg-(?!gradient-to-|clip-|opacity-|origin-|position-|repeat|size-|auto|cover|contain|none)\S+/;

const CUSTOM_DISPLAY_PATTERN =
  /(?:^|\s)(?:hidden|block|inline-block|inline|flex|inline-flex|grid|inline-grid|table|contents|flow-root)(?:\s|$)/;

export const Button: React.FC<ButtonProps> = ({
  children,
  variant,
  size = "md",
  isLoading = false,
  disabled,
  type = "button",
  className = "",
  ...props
}) => {
  const hasCustomSolidBg = CUSTOM_SOLID_BG_PATTERN.test(className);
  const hasCustomDisplay = CUSTOM_DISPLAY_PATTERN.test(className);
  const resolvedVariant = variant ?? (hasCustomSolidBg ? "unstyled" : "primary");

  const baseStyles = `${hasCustomDisplay ? "" : "inline-flex "}min-h-11 touch-manipulation items-center justify-center rounded-xl font-bold tracking-[-.01em] transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transform-none motion-reduce:transition-none`;
  const variants = {
    primary:
      "bg-gradient-to-br from-[var(--lx-primary)] to-[var(--lx-secondary)] text-white shadow-[0_12px_24px_rgba(50,63,184,.22)] hover:-translate-y-0.5 hover:shadow-[0_18px_30px_rgba(50,63,184,.3)] active:translate-y-0 active:scale-[0.98]",
    secondary:
      "bg-none border border-[var(--lx-border)] bg-[var(--lx-surface)] text-[var(--lx-ink)] shadow-sm hover:-translate-y-0.5 hover:border-[var(--lx-secondary)]/50 hover:shadow-md active:translate-y-0 active:scale-[0.98]",
    ghost:
      "bg-none bg-transparent text-[var(--lx-secondary)] hover:bg-[var(--lx-canvas)] active:bg-[var(--lx-canvas)]/80 active:scale-[0.98]",
    destructive:
      "bg-none bg-[var(--lx-destructive)] text-white shadow-sm hover:-translate-y-0.5 hover:bg-[var(--lx-destructive-hover)] hover:shadow-md active:translate-y-0 active:scale-[0.98]",
    unstyled: "bg-none",
  };
  const sizes = { sm: "px-3.5 py-2 text-sm", md: "px-4.5 py-2.5 text-sm", lg: "px-6 py-3.5 text-base" };

  return (
    <button
      type={type}
      className={`${baseStyles} ${variants[resolvedVariant]} ${sizes[size]} ${className}`}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      {...props}
    >
      {isLoading && <span aria-hidden="true" className="mr-2 inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" />}
      {children}
    </button>
  );
};
