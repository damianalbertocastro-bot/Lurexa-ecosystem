/**
 * Concrete hex/rgba tokens for React Native / Expo surfaces that cannot parse CSS variables.
 * Kept aligned with packages/tokens/src/theme.css.
 */
export interface NativeColorPalette {
  canvas: string;
  surface: string;
  surfaceElevated: string;
  ink: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  primary: string;
  secondary: string;
  accent: string;
  success: string;
  successSurface: string;
  warning: string;
  warningSurface: string;
  destructive: string;
  destructiveSurface: string;
  info: string;
  infoSurface: string;
  ctaInkOnAccent: string;
}

export const nativeColors: { light: NativeColorPalette; dark: NativeColorPalette } = {
  light: {
    canvas: "#f6f8ff",
    surface: "#ffffff",
    surfaceElevated: "#f4f7ff",
    ink: "#0a1c55",
    textSecondary: "#4e5f8f",
    textMuted: "#52628a",
    border: "#dfe7fb",
    primary: "#592bd6",
    secondary: "#1d5add",
    accent: "#06b6d4",
    success: "#047857",
    successSurface: "rgba(4, 120, 87, 0.12)",
    warning: "#b45309",
    warningSurface: "rgba(180, 83, 9, 0.12)",
    destructive: "#dc2626",
    destructiveSurface: "rgba(220, 38, 38, 0.12)",
    info: "#0369a1",
    infoSurface: "rgba(3, 105, 161, 0.12)",
    ctaInkOnAccent: "#04101e",
  },
  dark: {
    canvas: "#0a1128",
    surface: "#0d1836",
    surfaceElevated: "#131b2e",
    ink: "#f0f4ff",
    textSecondary: "#9cb1db",
    textMuted: "#93a4d3",
    border: "rgba(255, 255, 255, 0.14)",
    primary: "#7c4dff",
    secondary: "#3b82f6",
    accent: "#22d3ee",
    success: "#34d399",
    successSurface: "rgba(52, 211, 153, 0.16)",
    warning: "#fbbf24",
    warningSurface: "rgba(251, 191, 36, 0.16)",
    destructive: "#f87171",
    destructiveSurface: "rgba(248, 113, 113, 0.18)",
    info: "#38bdf8",
    infoSurface: "rgba(56, 189, 248, 0.16)",
    ctaInkOnAccent: "#04101e",
  },
} as const;
