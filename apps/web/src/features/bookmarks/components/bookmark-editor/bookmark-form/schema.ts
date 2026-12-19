import {
  bookmarkNoteValueSchema,
  bookmarkTitleSchema,
  bookmarkUrlSchema,
} from "@pantry/domain/bookmark";
import * as v from "valibot";

export const bookmarkFormSchema = v.object({
  note: bookmarkNoteValueSchema,
  title: bookmarkTitleSchema,
  url: bookmarkUrlSchema,
});

export type BookmarkFormInput = v.InferInput<typeof bookmarkFormSchema>;
export type BookmarkFormOutput = v.InferOutput<typeof bookmarkFormSchema>;
