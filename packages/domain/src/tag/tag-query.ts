import { normalizeTagNameParts } from "./tag";

const normalizedOf = (name: string): string =>
  normalizeTagNameParts(name).normalized;

const isPresent = (value: string): boolean => value !== "";

export const uniqueNormalizedTagNames = (
  inputs: readonly string[]
): string[] => [...new Set(inputs.map(normalizedOf).filter(isPresent))];

export const filterTagCandidates = <T extends { readonly name: string }>(
  sortedTags: readonly T[],
  query: string
): T[] => {
  const needle = normalizedOf(query);
  return needle === ""
    ? [...sortedTags]
    : sortedTags.filter((tag) => normalizedOf(tag.name).includes(needle));
};

const compareBy =
  <T>(...comparators: readonly ((a: T, b: T) => number)[]) =>
  (a: T, b: T): number => {
    for (const compare of comparators) {
      const order = compare(a, b);
      if (order !== 0) {
        return order;
      }
    }
    return 0;
  };

interface NavTag {
  readonly pinned: boolean;
  readonly sortOrder: number;
  readonly name: string;
}

const pinnedFirst = (a: NavTag, b: NavTag): number =>
  Number(b.pinned) - Number(a.pinned);

const bySortOrder = (a: NavTag, b: NavTag): number => a.sortOrder - b.sortOrder;

const byName = (a: NavTag, b: NavTag): number => a.name.localeCompare(b.name);

const compareNavOrder = compareBy<NavTag>(pinnedFirst, bySortOrder, byName);

export const sortTagsForNav = <T extends NavTag>(tags: readonly T[]): T[] =>
  tags.toSorted(compareNavOrder);
