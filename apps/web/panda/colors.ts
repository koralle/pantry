import { defineTokens } from "@pandacss/dev";

/**
 * Calm warm-neutral palette ("pantry shelf", muted): warm grays carry the
 * whole UI and one desaturated clay accent marks actions/active states.
 * No per-domain/per-tag hues and no gradients — differentiation comes from
 * text, icons, and weight, not color. Light-only by design (no dark palette).
 */
export const colors = defineTokens({
  colors: {
    pantry: {
      canvas: { value: "#fafaf9" },
      ink: { value: "#1c1917" },
      muted: { value: "#57534e" },
      faint: { value: "#6f675c" },
      line: { value: "#e8e4de" },
      lineStrong: { value: "#a8a29e" },
      accent: { value: "#8a4b31" },
      accentSoft: { value: "#f3ede7" },
      surface: { value: "#ffffff" },
      surfaceMuted: { value: "#f5f3f0" },
      star: { value: "#9c6b1e" },
      danger: { value: "#9e2f23" },
      dangerSoft: { value: "#faf1ef" },
      inboxStart: { value: "#f5f1ea" },
      inboxFg: { value: "#57534e" },
      inboxSub: { value: "#6f675c" },
    },
  },
});
