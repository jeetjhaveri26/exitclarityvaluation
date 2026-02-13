/**
 * Shared PDF style constants for @react-pdf/renderer documents.
 * All PDF documents should pull from these for visual consistency.
 */

export const colors = {
  // Neutrals
  white: "#ffffff",
  black: "#000000",
  dark: "#171717",

  // Slate scale
  slate50: "#f8fafc",
  slate100: "#f1f5f9",
  slate200: "#e2e8f0",
  slate300: "#cbd5e1",
  slate400: "#94a3b8",
  slate500: "#64748b",
  slate600: "#475569",
  slate700: "#334155",
  slate800: "#1e293b",
  slate900: "#0f172a",

  // Gray scale
  gray100: "#f3f4f6",
  gray200: "#e5e7eb",
  gray300: "#d1d5db",
  gray400: "#9ca3af",
  gray500: "#6b7280",
  gray600: "#4b5563",
  gray700: "#374151",

  // Red (high priority)
  red50: "#fef2f2",
  red100: "#fee2e2",
  red200: "#fecaca",
  red300: "#fca5a5",
  red600: "#dc2626",
  red700: "#b91c1c",

  // Amber (medium priority)
  amber50: "#fffbeb",
  amber100: "#fef3c7",
  amber200: "#fde68a",
  amber300: "#fcd34d",
  amber600: "#d97706",

  // Green (low priority / good)
  green50: "#f0fdf4",
  green100: "#dcfce7",
  green200: "#bbf7d0",
  green300: "#86efac",
  green600: "#16a34a",

  // Yellow (mentor tip)
  yellow50: "#fefce8",
  yellow200: "#fef08a",

  // Blue (links)
  blue600: "#2563eb",
} as const;

export const fontSize = {
  xs: 8,
  sm: 9,
  base: 10,
  md: 11,
  lg: 13,
  xl: 16,
  "2xl": 20,
  "3xl": 28,
  "4xl": 36,
} as const;

export const spacing = {
  px: 1,
  0.5: 2,
  1: 4,
  1.5: 6,
  2: 8,
  2.5: 10,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  8: 32,
  10: 40,
  12: 48,
  16: 64,
} as const;

/** Standard page padding (0.6in ≈ 43pt) */
export const pagePadding = 43;

/** Page footer styles shared across all PDF types */
export const footerStyles = {
  footer: {
    flexDirection: "row" as const,
    justifyContent: "space-between" as const,
    alignItems: "center" as const,
    paddingTop: 12,
    marginTop: "auto" as const,
    borderTopWidth: 1,
    borderTopColor: colors.gray200,
    fontSize: fontSize.xs,
    color: colors.slate400,
  },
  brandSmall: {
    fontWeight: 700 as const,
    color: colors.slate500,
  },
};
