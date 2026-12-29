import React from "react";

export interface LurexaIconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
}

function baseProps(size: number, className = "", rest: React.SVGProps<SVGSVGElement>) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.75,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
    className,
    ...rest,
  };
}

export function SunIcon({ size = 18, className = "", ...rest }: LurexaIconProps) {
  return (
    <svg {...baseProps(size, className, rest)}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
    </svg>
  );
}

export function MoonIcon({ size = 18, className = "", ...rest }: LurexaIconProps) {
  return (
    <svg {...baseProps(size, className, rest)}>
      <path d="M12 3a6.5 6.5 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </svg>
  );
}

export function TargetIcon({ size = 20, className = "", ...rest }: LurexaIconProps) {
  return (
    <svg {...baseProps(size, className, rest)}>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function GlobeIcon({ size = 20, className = "", ...rest }: LurexaIconProps) {
  return (
    <svg {...baseProps(size, className, rest)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />
    </svg>
  );
}

export function HandshakeIcon({ size = 20, className = "", ...rest }: LurexaIconProps) {
  return (
    <svg {...baseProps(size, className, rest)}>
      <path d="m11 17 2 2a1.5 1.5 0 0 0 2.12 0l4.38-4.38a3 3 0 0 0 0-4.24L17 8" />
      <path d="m13 7-2-2a1.5 1.5 0 0 0-2.12 0L4.5 9.38a3 3 0 0 0 0 4.24L7 16" />
      <path d="m8 12 2.5 2.5a1.5 1.5 0 0 0 2.12 0L16 11" />
    </svg>
  );
}

export function MicIcon({ size = 20, className = "", ...rest }: LurexaIconProps) {
  return (
    <svg {...baseProps(size, className, rest)}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" />
    </svg>
  );
}

export function SparklesIcon({ size = 20, className = "", ...rest }: LurexaIconProps) {
  return (
    <svg {...baseProps(size, className, rest)}>
      <path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z" />
      <path d="M19 3v3M20.5 4.5h-3M5 17v3M6.5 18.5h-3" />
    </svg>
  );
}

export function WaveformIcon({ size = 20, className = "", ...rest }: LurexaIconProps) {
  return (
    <svg {...baseProps(size, className, rest)}>
      <path d="M3 12v0M7 8v8M11 5v14M15 9v6M19 11v2" />
    </svg>
  );
}

export function CompassIcon({ size = 20, className = "", ...rest }: LurexaIconProps) {
  return (
    <svg {...baseProps(size, className, rest)}>
      <circle cx="12" cy="12" r="9" />
      <polygon points="16 8 14 14 8 16 10 10 16 8" />
    </svg>
  );
}

export function AwardIcon({ size = 20, className = "", ...rest }: LurexaIconProps) {
  return (
    <svg {...baseProps(size, className, rest)}>
      <circle cx="12" cy="9" r="6" />
      <path d="M8.5 14.5 7 22l5-2.5L17 22l-1.5-7.5" />
    </svg>
  );
}

export function BookOpenIcon({ size = 20, className = "", ...rest }: LurexaIconProps) {
  return (
    <svg {...baseProps(size, className, rest)}>
      <path d="M2 5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v15a2 2 0 0 0-2-2H4a2 2 0 0 1-2-2V5Z" />
      <path d="M22 5a2 2 0 0 0-2-2h-6a2 2 0 0 0-2 2v15a2 2 0 0 1 2-2h6a2 2 0 0 0 2-2V5Z" />
    </svg>
  );
}

export function ShieldCheckIcon({ size = 20, className = "", ...rest }: LurexaIconProps) {
  return (
    <svg {...baseProps(size, className, rest)}>
      <path d="M12 3 4.5 6v6c0 4.5 3.2 8.2 7.5 9 4.3-.8 7.5-4.5 7.5-9V6L12 3Z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

export function LayersIcon({ size = 20, className = "", ...rest }: LurexaIconProps) {
  return (
    <svg {...baseProps(size, className, rest)}>
      <path d="m12 3 9 5-9 5-9-5 9-5Z" />
      <path d="m3 12 9 5 9-5M3 16l9 5 9-5" />
    </svg>
  );
}

export function MessageCircleIcon({ size = 20, className = "", ...rest }: LurexaIconProps) {
  return (
    <svg {...baseProps(size, className, rest)}>
      <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 12.5 3 8.5 8.5 0 0 1 21 11.5Z" />
    </svg>
  );
}

export function HeadphonesIcon({ size = 20, className = "", ...rest }: LurexaIconProps) {
  return (
    <svg {...baseProps(size, className, rest)}>
      <path d="M4 15v-3a8 8 0 0 1 16 0v3" />
      <rect x="3" y="14" width="4" height="6" rx="1.5" />
      <rect x="17" y="14" width="4" height="6" rx="1.5" />
    </svg>
  );
}
