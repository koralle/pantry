/**
 * @file index.tsx
 *
 * Input:    tag name
 * Output:   TagChip / TagDot components
 * Position: Compact tag label used in bookmark rows, detail, and tag lists
 *
 * SYNC: When modified, update these files to stay in sync:
 * - ./index.stories.tsx
 * - ./styles.ts (chip + dot recipes)
 */

import { css, cx } from "styled-system/css";

import { tagChip, tagDot } from "./styles";

export interface TagDotProps {
  className?: string | undefined;
}

/** Decorative neutral dot — always `aria-hidden`, meaning comes from the tag name. */
export const TagDot = ({ className }: TagDotProps) => (
  <i aria-hidden className={cx(tagDot, className)} />
);

export interface TagChipProps {
  name: string;
  className?: string | undefined;
}

export const TagChip = ({ name, className }: TagChipProps) => (
  <span className={cx(tagChip({ visual: "label" }), className)}>
    <TagDot />
    <span className={truncate}>{name}</span>
  </span>
);

const truncate = css({
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
});
