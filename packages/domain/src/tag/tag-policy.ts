import { normalizeTagNameParts, parseTagName } from "./tag";

const normalizedOf = (name: string): string =>
  normalizeTagNameParts(name).normalized;

export const tagNamesMatch = (left: string, right: string): boolean =>
  normalizedOf(left) === normalizedOf(right);

export const findTagBySameName = <T extends { readonly name: string }>(
  tags: readonly T[],
  query: string
): T | null => tags.find((tag) => tagNamesMatch(tag.name, query)) ?? null;

export const canCreateTagNamed = (
  query: string,
  tags: readonly { readonly name: string }[]
): boolean => parseTagName(query).ok && findTagBySameName(tags, query) === null;
