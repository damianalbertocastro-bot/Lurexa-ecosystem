import React from "react";

export interface ProgressBarProps {
  value: number;
  showLabel?: boolean;
  className?: string;
  ariaLabel?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  value,
  showLabel = false,
  className = "",
  ariaLabel = "Progress",
}) => {
  const clampedValue = Number.isFinite(value) ? Math.min(100, Math.max(0, Math.round(value))) : 0;
  return (
    <div className={`flex w-full items-center gap-3 ${className}`}>
      <div
        role="progressbar"
        aria-valuenow={clampedValue}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={ariaLabel}
        className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--lx-border)]"
      >
        <div
          className={`h-full rounded-full bg-gradient-to-r from-[var(--lx-primary)] via-[var(--lx-secondary)] to-[var(--lx-accent)] transition-all duration-500 ease-out ${
            clampedValue > 0 ? "min-w-[6px]" : ""
          }`}
          style={{ width: `${clampedValue}%` }}
        />
      </div>
      {showLabel && (
        <span className="min-w-[35px] text-right text-xs font-bold text-[var(--lx-muted)]">
          {clampedValue}%
        </span>
      )}
    </div>
  );
};