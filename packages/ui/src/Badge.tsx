import React from "react";

export interface BadgeProps { children: React.ReactNode; variant?: "default" | "success" | "warning" | "info" | "danger"; className?: string; }

export const Badge: React.FC<BadgeProps> = ({ children, variant = "default", className = "" }) => {
  const styles = {
    default: "bg-[var(--lx-canvas)] text-[var(--lx-secondary)] border border-[var(--lx-border)]",
    success: "bg-[var(--lx-success-surface)] text-[var(--lx-success-text)] border border-[var(--lx-success-text)]/25",
    warning: "bg-[var(--lx-warning-surface)] text-[var(--lx-warning-text)] border border-[var(--lx-warning-text)]/25",
    info: "bg-[var(--lx-info-surface)] text-[var(--lx-info-text)] border border-[var(--lx-info-text)]/25",
    danger: "bg-[var(--lx-destructive-surface)] text-[var(--lx-destructive-text)] border border-[var(--lx-destructive-text)]/25",
  };
  return <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-extrabold tracking-[-.01em] ${styles[variant]} ${className}`}>{children}</span>;
};