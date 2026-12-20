import { defineTokens } from "@pandacss/dev";

/** Warm-tinted shadows (brown, not blue-black) to match the cream canvas. */
export const shadows = defineTokens({
  shadows: {
    surface: {
      value:
        "0 1px 2px rgba(92, 64, 38, 0.05), 0 2px 8px -2px rgba(92, 64, 38, 0.05)",
    },
    card: {
      value:
        "0 1px 2px rgba(92, 64, 38, 0.06), 0 4px 12px -2px rgba(92, 64, 38, 0.05)",
    },
    cardHover: {
      value:
        "0 2px 4px rgba(92, 64, 38, 0.07), 0 10px 24px -4px rgba(92, 64, 38, 0.12)",
    },
    accentRing: { value: "0 0 0 3px {colors.accent.subtle}" },
    dialog: {
      value:
        "0 4px 12px rgba(62, 42, 24, 0.08), 0 24px 48px -12px rgba(62, 42, 24, 0.22)",
    },
    fab: {
      value:
        "0 4px 12px rgba(188, 70, 32, 0.3), 0 10px 24px -6px rgba(188, 70, 32, 0.38)",
    },
  },
});
