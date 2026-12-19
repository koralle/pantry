import {
  bookmarkIdSchema,
  bookmarkNoteValueSchema,
  bookmarkTitleSchema,
  bookmarkUrlSchema,
  bookmarkVersionSchema,
} from "@pantry/domain/bookmark";
import type {
  BookmarkId,
  BookmarkNoteValue,
  BookmarkTitle,
  BookmarkUrl,
  BookmarkVersion,
} from "@pantry/domain/bookmark";
import { tagIdSchema, tagNameSchema } from "@pantry/domain/tag";
import type { TagId, TagName } from "@pantry/domain/tag";
import { uuidv7 } from "uuidv7";
import * as v from "valibot";

import { userIdSchema } from "../../../domain/user-id";
import type { UserId } from "../../../domain/user-id";

export const bookmarkId = (value: string = uuidv7()): BookmarkId =>
  v.parse(bookmarkIdSchema, value);

export const bookmarkUrl = (value: string): BookmarkUrl =>
  v.parse(bookmarkUrlSchema, value);

export const bookmarkTitle = (value: string): BookmarkTitle =>
  v.parse(bookmarkTitleSchema, value);

export const bookmarkNote = (value: string | null): BookmarkNoteValue =>
  v.parse(bookmarkNoteValueSchema, value);

export const bookmarkVersion = (value = 1): BookmarkVersion =>
  v.parse(bookmarkVersionSchema, value);

export const tagId = (value: number): TagId => v.parse(tagIdSchema, value);

export const tagName = (value: string): TagName =>
  v.parse(tagNameSchema, value);

export const userId = (value: string): UserId => v.parse(userIdSchema, value);
