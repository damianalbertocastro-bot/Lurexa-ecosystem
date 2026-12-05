"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type ToastVariant = "success" | "error" | "info";

export interface ToastMessage {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
  durationMs?: number;
}

interface ToastContextValue {
  toast: (options: Omit<ToastMessage, "id">) => void;
}

/* ------------------------------------------------------------------ */
/*  Context                                                            */
/* ------------------------------------------------------------------ */

const ToastContext = createContext<ToastContextValue | null>(null);

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within <ToastProvider>");
  return ctx;
}

/* ------------------------------------------------------------------ */
/*  Individual Toast                                                   */
/* ------------------------------------------------------------------ */

const variantStyles: Record<ToastVariant, { bg: string; border: string; icon: string; iconColor: string; progress: string }> = {
  success: { bg: "bg-[var(--lx-surface)]", border: "border-[var(--lx-success)]/40", icon: "✓", iconColor: "bg-[var(--lx-success)] text-white", progress: "bg-[var(--lx-success)]" },
  error:   { bg: "bg-[var(--lx-surface)]", border: "border-[var(--lx-destructive)]/40", icon: "✕", iconColor: "bg-[var(--lx-destructive)] text-white", progress: "bg-[var(--lx-destructive)]" },
  info:    { bg: "bg-[var(--lx-surface)]", border: "border-[var(--lx-info)]/40", icon: "i", iconColor: "bg-[var(--lx-info)] text-white", progress: "bg-[var(--lx-info)]" },
};

function ToastItem({ message, onDismiss }: { message: ToastMessage; onDismiss: (id: string) => void }) {
  const [exiting, setExiting] = useState(false);
  const [paused, setPaused] = useState(false);
  const style = variantStyles[message.variant];
  const duration = message.durationMs ?? 4000;

  const handleDismiss = useCallback(() => {
    setExiting(true);
    setTimeout(() => onDismiss(message.id), 250);
  }, [message.id, onDismiss]);

  React.useEffect(() => {
    if (paused) return;
    const timer = setTimeout(handleDismiss, duration);
    return () => clearTimeout(timer);
  }, [duration, handleDismiss, paused]);

  const isUrgent = message.variant === "error";

  return (
    <div
      role={isUrgent ? "alert" : "status"}
      aria-live={isUrgent ? "assertive" : "polite"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={`${exiting ? "animate-slide-out-right" : "animate-slide-in-right"} pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border ${style.border} ${style.bg} p-4 shadow-[0_16px_40px_rgba(0,0,0,.1)]`}
    >
      <span
        aria-hidden="true"
        className={`mt-0.5 grid h-6 w-6 flex-shrink-0 place-items-center rounded-full text-xs font-black ${style.iconColor}`}
      >
        {style.icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-[var(--lx-ink)]">{message.title}</p>
        {message.description && <p className="mt-0.5 text-xs text-[var(--lx-muted)]">{message.description}</p>}
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--lx-canvas)]">
          <div
            className={`h-full rounded-full ${style.progress} animate-toast-progress`}
            style={{
              animationDuration: `${duration}ms`,
              animationPlayState: paused ? "paused" : "running",
            }}
          />
        </div>
      </div>
      <button
        type="button"
        onClick={handleDismiss}
        className="grid min-h-6 min-w-6 flex-shrink-0 place-items-center rounded-lg text-[var(--lx-muted)] transition hover:bg-[var(--lx-canvas)] hover:text-[var(--lx-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--lx-focus-ring,#1d5add)]"
        aria-label="Dismiss notification"
      >
        <span aria-hidden="true" className="text-xs">✕</span>
      </button>
    </div>
  );
}

export interface ToastProviderProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- React 18/19 monorepo cross-version compatibility
  children?: any;
}

export function ToastProvider({ children }: ToastProviderProps) {
  const [messages, setMessages] = useState<ToastMessage[]>([]);
  const [mounted, setMounted] = useState(false);
  const counterRef = useRef(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  const toast = useCallback((options: Omit<ToastMessage, "id">) => {
    const id = `toast-${++counterRef.current}-${Date.now()}`;
    setMessages((prev) => [...prev, { ...options, id }]);
  }, []);

  const dismiss = useCallback((id: string) => {
    setMessages((prev) => prev.filter((m) => m.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      {mounted
        ? ((createPortal(
            <div
              role="region"
              aria-label="Notifications"
              className="pointer-events-none fixed right-0 top-0 z-[60] flex max-h-screen w-full flex-col items-end gap-3 p-4 sm:max-w-md sm:p-6"
            >
              {messages.map((msg) => (
                <ToastItem key={msg.id} message={msg} onDismiss={dismiss} />
              ))}
            </div>,
            document.body,
          ) as unknown) as React.ReactNode)
        : null}
    </ToastContext.Provider>
  );
}
