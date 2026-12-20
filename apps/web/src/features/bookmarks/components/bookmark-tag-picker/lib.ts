import {
  canCreateTagNamed,
  findTagBySameName,
} from "@pantry/domain/tag-policy";

export { filterTagCandidates } from "@pantry/domain/tag-query";

export interface NamedTag {
  readonly id: number;
  readonly name: string;
}

export interface TagCandidate {
  readonly id: number;
  readonly name: string;
  readonly pinned: boolean;
  readonly sortOrder: number;
}

export const canOfferCreateTag = (input: {
  readonly query: string;
  readonly tags: readonly { readonly name: string }[];
  readonly tagsReady: boolean;
}): boolean => input.tagsReady && canCreateTagNamed(input.query, input.tags);

export const toggleSelectedTag = (
  selected: readonly NamedTag[],
  tag: NamedTag
): NamedTag[] => {
  if (selected.some((item) => item.id === tag.id)) {
    return selected.filter((item) => item.id !== tag.id);
  }
  return [...selected, tag];
};

export const resolveCreateTagConflict = (input: {
  readonly query: string;
  readonly tags: readonly NamedTag[];
}): NamedTag | null => {
  const match = findTagBySameName(input.tags, input.query);
  return match === null ? null : { id: match.id, name: match.name };
};
