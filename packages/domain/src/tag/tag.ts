import type { InferOutput } from "valibot";
import * as v from "valibot";

import { aggregateSchema, valueObjectSchema } from "../ddd";

const TAG_NAME_MAX_LENGTH = 32;

const TAG_COLOR_PATTERN = /^#(?:[\da-f]{3}|[\da-f]{6})$/iu;

export type TagNameIssue = "empty" | "too-long";

export interface TagNameParts {
  readonly display: string;
  readonly normalized: string;
}

interface TagNameRule {
  readonly fails: (name: TagNameParts) => boolean;
  readonly issue: TagNameIssue;
}

const TAG_NAME_RULES: readonly TagNameRule[] = [
  { fails: ({ display }) => display === "", issue: "empty" },
  {
    fails: ({ display }) => display.length > TAG_NAME_MAX_LENGTH,
    issue: "too-long",
  },
];

const violatedRule = (name: TagNameParts): TagNameRule | undefined =>
  TAG_NAME_RULES.find((rule) => rule.fails(name));

const violatedIssue = (name: TagNameParts): TagNameIssue | undefined =>
  violatedRule(name)?.issue;

export const normalizeTagNameParts = (input: string): TagNameParts => {
  const display = input.trim().normalize("NFC");
  return { display, normalized: display.toLowerCase() };
};

export const tagNameSchema = valueObjectSchema(
  "TagName",
  v.pipe(
    v.string("タグ名を入力してください"),
    v.transform(normalizeTagNameParts),
    v.check(
      (name) => violatedIssue(name) !== "empty",
      "タグ名を入力してください"
    ),
    v.check(
      (name) => violatedIssue(name) !== "too-long",
      `タグ名は${TAG_NAME_MAX_LENGTH}文字以内で入力してください`
    )
  )
);

export type TagName = InferOutput<typeof tagNameSchema>;

export type TagNameValidation =
  | { readonly ok: true; readonly value: TagName }
  | { readonly ok: false; readonly issue: TagNameIssue };

export const parseTagName = (input: string): TagNameValidation => {
  const result = v.safeParse(tagNameSchema, input);
  if (result.success) {
    return { ok: true, value: result.output };
  }
  return {
    issue: violatedIssue(normalizeTagNameParts(input)) ?? "empty",
    ok: false,
  };
};

export const tagIdSchema = valueObjectSchema(
  "TagId",
  v.pipe(v.number(), v.integer(), v.minValue(1))
);

export type TagId = InferOutput<typeof tagIdSchema>;

export const tagColorSchema = valueObjectSchema(
  "TagColor",
  v.pipe(v.string(), v.regex(TAG_COLOR_PATTERN))
);

export type TagColor = InferOutput<typeof tagColorSchema>;

export const tagSchema = aggregateSchema(tagIdSchema, {
  color: v.nullable(tagColorSchema),
  lastUsedAt: v.nullable(v.date()),
  name: tagNameSchema,
  pinned: v.boolean(),
  sortOrder: v.number(),
});

export type Tag = InferOutput<typeof tagSchema>;

export type RenameTagResult =
  | { readonly ok: true; readonly value: Tag }
  | { readonly ok: false; readonly issue: TagNameIssue };

export const renameTag = (tag: Tag, input: string): RenameTagResult => {
  const parsed = parseTagName(input);
  return parsed.ok
    ? { ok: true, value: { ...tag, name: parsed.value } }
    : parsed;
};
