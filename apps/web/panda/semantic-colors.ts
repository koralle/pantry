import { defineSemanticTokens } from "@pandacss/dev";

/**
 * Semantic tokens for the light-only warm theme. No `_osDark` variants:
 * dark mode was removed on purpose (see colors.ts).
 */
export const semanticColors = defineSemanticTokens({
  colors: {
    bg: {
      canvas: { value: { base: "{colors.pantry.canvas}" } },
      surface: { value: { base: "{colors.pantry.surface}" } },
      surfaceTranslucent: {
        value: {
          base: "color-mix(in oklab, {colors.pantry.surface} 86%, transparent)",
        },
      },
    },
    fg: {
      default: { value: { base: "{colors.pantry.ink}" } },
      muted: { value: { base: "{colors.pantry.muted}" } },
      faint: { value: { base: "{colors.pantry.faint}" } },
    },
    border: {
      default: { value: { base: "{colors.pantry.line}" } },
      control: { value: { base: "{colors.pantry.lineStrong}" } },
      accent: {
        value: {
          base: "color-mix(in oklab, {colors.pantry.accent} 38%, {colors.pantry.line})",
        },
      },
      danger: {
        value: {
          base: "color-mix(in oklab, {colors.pantry.danger} 55%, {colors.pantry.line})",
        },
      },
    },
    accent: {
      solid: { value: { base: "{colors.pantry.accent}" } },
      solidHover: {
        value: {
          base: "color-mix(in oklab, {colors.pantry.accent} 85%, {colors.pantry.ink})",
        },
      },
      subtle: { value: { base: "{colors.pantry.accentSoft}" } },
      hover: {
        value: {
          base: "color-mix(in oklab, {colors.pantry.accent} 10%, {colors.pantry.canvas})",
        },
      },
      fg: { value: { base: "{colors.pantry.surface}" } },
    },
    danger: {
      solid: { value: { base: "{colors.pantry.danger}" } },
      surface: { value: { base: "{colors.pantry.dangerSoft}" } },
      border: {
        value: {
          base: "color-mix(in oklab, {colors.pantry.danger} 35%, {colors.pantry.line})",
        },
      },
    },
    surface: {
      muted: { value: { base: "{colors.pantry.surfaceMuted}" } },
      header: { value: { base: "{colors.pantry.canvas}" } },
      rail: {
        value: {
          base: "color-mix(in oklab, {colors.pantry.line} 26%, {colors.pantry.canvas})",
        },
      },
      tag: {
        value: {
          base: "color-mix(in oklab, {colors.pantry.accent} 8%, {colors.pantry.canvas})",
        },
      },
    },
    inbox: {
      bgStart: { value: { base: "{colors.pantry.inboxStart}" } },
      bgEnd: { value: { base: "{colors.pantry.inboxEnd}" } },
      fg: { value: { base: "{colors.pantry.inboxFg}" } },
      sub: { value: { base: "{colors.pantry.inboxSub}" } },
      border: {
        value: {
          base: "color-mix(in oklab, {colors.pantry.inboxFg} 24%, {colors.pantry.line})",
        },
      },
    },
    star: {
      solid: { value: { base: "{colors.pantry.star}" } },
    },
    overlay: {
      backdrop: {
        value: {
          base: "color-mix(in oklab, {colors.pantry.ink} 38%, transparent)",
        },
      },
    },
    skeleton: {
      start: {
        value: {
          base: "color-mix(in oklab, {colors.pantry.line} 55%, {colors.pantry.canvas})",
        },
      },
      middle: {
        value: {
          base: "color-mix(in oklab, {colors.pantry.line} 20%, {colors.pantry.canvas})",
        },
      },
    },
  },
});
