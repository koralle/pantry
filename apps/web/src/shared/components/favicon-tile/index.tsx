/**
 * @file index.tsx
 *
 * Input:    domain string, fetch-failure flag, size
 * Output:   FaviconTile component
 * Position: Neutral letter tile used in bookmark rows and detail header
 *
 * SYNC: When modified, update these files to stay in sync:
 * - ./index.stories.tsx
 */

import { Globe } from "lucide-react";
import { cva, cx } from "styled-system/css";

const faviconTile = cva({
  base: {
    alignItems: "center",
    background: "surface.muted",
    borderColor: "border.default",
    borderRadius: "box",
    borderStyle: "solid",
    borderWidth: "thin",
    color: "fg.muted",
    display: "inline-flex",
    flexShrink: "0",
    fontWeight: "bold",
    justifyContent: "center",
    lineHeight: "1",
    userSelect: "none",
  },
  defaultVariants: {
    failed: false,
    size: "sm",
  },
  variants: {
    size: {
      sm: {
        blockSize: "[1.5rem]",
        fontSize: "2xs",
        inlineSize: "[1.5rem]",
      },
      md: {
        blockSize: "[1.75rem]",
        fontSize: "2xs",
        inlineSize: "[1.75rem]",
      },
      lg: {
        blockSize: "[2.25rem]",
        fontSize: "sm",
        inlineSize: "[2.25rem]",
      },
    },
    failed: {
      false: {},
      true: {
        color: "fg.faint",
      },
    },
  },
});

export interface FaviconTileProps {
  domain: string;
  failed?: boolean | undefined;
  size?: "sm" | "md" | "lg" | undefined;
  className?: string | undefined;
}

/**
 * Decorative domain tile — the row/link around it already names the site,
 * so the tile is `aria-hidden` and must not be announced twice.
 */
export const FaviconTile = ({
  domain,
  failed = false,
  size,
  className,
}: FaviconTileProps) => (
  <span aria-hidden className={cx(faviconTile({ failed, size }), className)}>
    {failed ? (
      <Globe size={size === "lg" ? 16 : 13} strokeWidth={2} />
    ) : (
      domain.charAt(0).toUpperCase()
    )}
  </span>
);
