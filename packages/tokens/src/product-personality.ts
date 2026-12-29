export type LurexaExperienceId =
  | "master"
  | "learn"
  | "coach"
  | "teach"
  | "admin"
  | "insight"
  | "studio"
  | "campus"
  | "docs";

export type ProductPersonality = {
  name: string;
  character: string;
  interactionEmphasis: string;
  palette: {
    ink: string;
    primary: string;
    secondary: string;
    accent: string;
    canvas: string;
    surface: string;
  };
  darkPalette?: {
    ink: string;
    primary: string;
    secondary: string;
    accent: string;
    canvas: string;
    surface: string;
  };
  shape: "institutional" | "soft" | "expressive" | "professional" | "structured" | "analytical" | "creative" | "editorial";
  density: "spacious" | "balanced" | "compact";
  motion: "restrained" | "gentle" | "responsive" | "purposeful" | "precise" | "data-led" | "expressive" | "minimal";
};

/**
 * Lurexa uses one visual grammar with distinct product personalities.
 * These values align with the runtime CSS [data-product] blocks in theme.css.
 */
export const productPersonalities: Record<LurexaExperienceId, ProductPersonality> = {
  master: {
    name: "Lurexa",
    character: "Institutional, foundational, trusted, quietly ambitious.",
    interactionEmphasis: "Ecosystem orientation, trust, company-level narrative, and product discovery.",
    palette: { ink: "#0a1c55", primary: "#592bd6", secondary: "#1d5add", accent: "#06b6d4", canvas: "#f6f8ff", surface: "#ffffff" },
    darkPalette: { ink: "#f0f4ff", primary: "#7c4dff", secondary: "#3b82f6", accent: "#22d3ee", canvas: "#060d21", surface: "#0d1836" },
    shape: "institutional",
    density: "spacious",
    motion: "restrained",
  },
  learn: {
    name: "Lurexa Learn",
    character: "Inviting, progressive, calm, optimistic, confidence-building.",
    interactionEmphasis: "Clear next action, visible progress, low cognitive load, and learner momentum.",
    palette: { ink: "#0f172a", primary: "#4f46e5", secondary: "#0284c7", accent: "#0d9488", canvas: "#f7f9ff", surface: "#ffffff" },
    darkPalette: { ink: "#f1f5f9", primary: "#5b5ce6", secondary: "#38bdf8", accent: "#2dd4bf", canvas: "#070e1f", surface: "#0f1a33" },
    shape: "soft",
    density: "balanced",
    motion: "gentle",
  },
  coach: {
    name: "Lurexa Coach",
    character: "Conversational, alive, supportive, immediate, encouraging.",
    interactionEmphasis: "Speaking turns, listening state, responsive feedback, confidence, and safe experimentation.",
    palette: { ink: "#0b2239", primary: "#0f766e", secondary: "#0284c7", accent: "#06b6d4", canvas: "#f3fbfc", surface: "#ffffff" },
    darkPalette: { ink: "#edf8fa", primary: "#0f766e", secondary: "#38bdf8", accent: "#22d3ee", canvas: "#05131c", surface: "#0b1f2c" },
    shape: "expressive",
    density: "balanced",
    motion: "responsive",
  },
  teach: {
    name: "Lurexa Teach",
    character: "Professional, developmental, reflective, credible, aspirational.",
    interactionEmphasis: "Professional growth, evidence, reflection, credentials, and educator community.",
    palette: { ink: "#1a1830", primary: "#5b21b6", secondary: "#1e40af", accent: "#0f766e", canvas: "#faf7f2", surface: "#ffffff" },
    darkPalette: { ink: "#f5f2eb", primary: "#6d28d9", secondary: "#60a5fa", accent: "#2dd4bf", canvas: "#0c0a18", surface: "#151228" },
    shape: "professional",
    density: "balanced",
    motion: "purposeful",
  },
  admin: {
    name: "Lurexa Admin",
    character: "Authoritative, stable, operational, trustworthy, controlled.",
    interactionEmphasis: "Permissions, institutional health, auditability, risk, and consequential actions.",
    palette: { ink: "#0a1c55", primary: "#592bd6", secondary: "#1d5add", accent: "#06b6d4", canvas: "#f6f8ff", surface: "#ffffff" },
    darkPalette: { ink: "#f0f4ff", primary: "#7c4dff", secondary: "#3b82f6", accent: "#22d3ee", canvas: "#060d21", surface: "#0d1836" },
    shape: "structured",
    density: "compact",
    motion: "precise",
  },
  insight: {
    name: "Lurexa Insight",
    character: "Analytical, lucid, evidence-led, precise, interpretive.",
    interactionEmphasis: "Comparison, trends, explanation, confidence ranges, and decision support without false precision.",
    palette: { ink: "#0b1f45", primary: "#1d4ed8", secondary: "#0f766e", accent: "#0284c7", canvas: "#f5f8fc", surface: "#ffffff" },
    darkPalette: { ink: "#f0f6ff", primary: "#2563eb", secondary: "#2dd4bf", accent: "#38bdf8", canvas: "#07101f", surface: "#0e1a30" },
    shape: "analytical",
    density: "compact",
    motion: "data-led",
  },
  studio: {
    name: "Lurexa Studio",
    character: "Creative, constructive, expressive, modular, maker-oriented.",
    interactionEmphasis: "Authoring, composition, preview, iteration, validation, and reusable learning assets.",
    palette: { ink: "#1e143d", primary: "#6d28d9", secondary: "#be185d", accent: "#0891b2", canvas: "#fbf8ff", surface: "#ffffff" },
    darkPalette: { ink: "#f6f2ff", primary: "#7c3aed", secondary: "#f472b6", accent: "#22d3ee", canvas: "#0c081a", surface: "#150f2b" },
    shape: "creative",
    density: "balanced",
    motion: "expressive",
  },
  campus: {
    name: "Lurexa Campus",
    character: "Connected, institutional, intelligent, community-ready.",
    interactionEmphasis: "Institutional deployment, cohort learning, campus community, and cross-departmental operations.",
    palette: { ink: "#0a1c55", primary: "#0a1c55", secondary: "#2160df", accent: "#06b6d4", canvas: "#f4f7fc", surface: "#ffffff" },
    darkPalette: { ink: "#f0f4ff", primary: "#3b82f6", secondary: "#60a5fa", accent: "#22d3ee", canvas: "#060d21", surface: "#0d1836" },
    shape: "institutional",
    density: "balanced",
    motion: "purposeful",
  },
  docs: {
    name: "Lurexa Docs",
    character: "Structured, intelligent, knowledge-oriented, navigable, quietly technical.",
    interactionEmphasis: "Reading, search, source provenance, information hierarchy, cross-reference, and deep understanding.",
    palette: { ink: "#0a1c55", primary: "#592bd6", secondary: "#1d5add", accent: "#06b6d4", canvas: "#f6f8ff", surface: "#ffffff" },
    darkPalette: { ink: "#f0f4ff", primary: "#7c4dff", secondary: "#3b82f6", accent: "#22d3ee", canvas: "#060d21", surface: "#0d1836" },
    shape: "editorial",
    density: "balanced",
    motion: "minimal",
  },
};
