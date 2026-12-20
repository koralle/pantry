import { defineTokens } from "@pandacss/dev";

/**
 * Warm light-only palette ("pantry shelf"): cream canvas, warm-white surfaces,
 * terracotta accent. There is intentionally no dark palette — the app always
 * renders light regardless of OS color scheme.
 */
export const colors = defineTokens({
  colors: {
    pantry: {
      canvas: { value: "#faf6ef" },
      ink: { value: "#2e2118" },
      muted: { value: "#66584a" },
      faint: { value: "#7a6c5d" },
      line: { value: "#e9ddcb" },
      lineStrong: { value: "#c9b299" },
      accent: { value: "#bc4620" },
      accentSoft: { value: "#fbeadd" },
      surface: { value: "#fffdf9" },
      surfaceMuted: { value: "#f4ecdd" },
      star: { value: "#b45309" },
      danger: { value: "#b42318" },
      dangerSoft: { value: "#fdf0ec" },
      inboxStart: { value: "#fff6de" },
      inboxEnd: { value: "#ffedb8" },
      inboxFg: { value: "#92400e" },
      inboxSub: { value: "#7c4a12" },
      brandStart: { value: "#e0653a" },
      brandEnd: { value: "#bc421c" },
    },
    domain: {
      teal: { value: "#0d9488" },
      blue: { value: "#2563eb" },
      violet: { value: "#7c3aed" },
      pink: { value: "#db2777" },
      green: { value: "#15803d" },
      orange: { value: "#ea580c" },
      yellow: { value: "#ca8a04" },
      slate: { value: "#78716c" },
    },
  },
});
