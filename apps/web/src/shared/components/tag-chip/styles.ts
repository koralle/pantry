import { css, cva } from "styled-system/css";

export const tagChip = cva({
  base: {
    background: "surface.tag",
    borderColor: "border.default",
    borderRadius: "full",
    borderStyle: "solid",
    borderWidth: "thin",
    color: "fg.default",
    transitionDuration: "hover",
    transitionProperty: "background-color, border-color",
    transitionTimingFunction: "out",
  },
  defaultVariants: {
    visual: "interactive",
  },
  variants: {
    visual: {
      interactive: {
        cursor: "pointer",
        minBlockSize: "touch",
        paddingBlock: "2",
        paddingInline: "3",
      },
      label: {
        alignItems: "center",
        columnGap: "1.5",
        cursor: "default",
        display: "inline-flex",
        fontSize: "2xs",
        fontWeight: "semibold",
        lineHeight: "tight",
        minBlockSize: "0",
        paddingBlock: "1",
        paddingInline: "2",
      },
      link: {
        "@media (hover: hover) and (pointer: fine)": {
          "&:hover": {
            background: "accent.subtle",
            borderColor: "border.accent",
          },
        },
        alignItems: "center",
        columnGap: "1.5",
        display: "inline-flex",
        fontSize: "2xs",
        fontWeight: "medium",
        minBlockSize: "[1.75rem]",
        paddingBlock: "1",
        paddingInline: "2.5",
        textDecoration: "none",
      },
    },
  },
});

export const tagDot = css({
  background: "fg.faint",
  blockSize: "[0.5rem]",
  borderRadius: "full",
  display: "inline-block",
  flexShrink: "0",
  inlineSize: "[0.5rem]",
});
