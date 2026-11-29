import { z } from "zod";
import { mediaStatusSchema, mediaTypeSchema } from "./enums";

// ───────── Field rules (shared by the browser and the server) ─────────

export const TITLE_MAX = 200;
export const DESCRIPTION_MAX = 5000;
export const NOTES_MAX = 10000;
export const CUSTOM_TYPE_LABEL_MAX = 40;
export const GENRE_NAME_MAX = 40;
export const TAG_NAME_MAX = 30;
export const SOURCE_URL_MAX = 2048;
export const MAX_GENRES_PER_MEDIA = 20;
export const MAX_TAGS_PER_MEDIA = 20;
export const MAX_PAGE_SIZE = 50;
export const DEFAULT_PAGE_SIZE = 24;

export const titleSchema = z
  .string()
  .trim()
  .min(1, "Enter a title.")
  .max(TITLE_MAX, `Title must be at most ${TITLE_MAX} characters.`);

export const descriptionSchema = z
  .string()
  .trim()
  .max(DESCRIPTION_MAX, `Description must be at most ${DESCRIPTION_MAX} characters.`);

export const notesSchema = z
  .string()
  .trim()
  .max(NOTES_MAX, `Notes must be at most ${NOTES_MAX} characters.`);

export const customTypeLabelSchema = z
  .string()
  .trim()
  .min(1, "Enter a name for this type.")
  .max(CUSTOM_TYPE_LABEL_MAX, `Use at most ${CUSTOM_TYPE_LABEL_MAX} characters.`);

export const releaseYearSchema = z
  .number("Enter a year.")
  .int("Use a whole year.")
  .min(1888, "Year must be 1888 or later.")
  .max(2100, "Year must be 2100 or earlier.");

/** 0-10 with at most one decimal. Missing = null (never 0). */
export const ratingSchema = z
  .number("Enter a rating between 0 and 10.")
  .min(0, "Rating must be between 0 and 10.")
  .max(10, "Rating must be between 0 and 10.")
  .refine(
    (value) => Math.abs(value * 10 - Math.round(value * 10)) < 1e-9,
    "Use at most one decimal place.",
  );

const hasSpaceOrControlCharacter = (value: string) => {
  for (const character of value) {
    const code = character.codePointAt(0) ?? 0;
    if (code <= 0x20 || code === 0x7f) return true;
  }
  return false;
};

// scheme://host[:port][/path?query#fragment]. The host part may not contain @ (no user:password@) or backslashes.
const SOURCE_URL_PATTERN = /^https?:\/\/[^/?#@\\]+(?:[/?#].*)?$/i;

/**
 * Only http(s) links, no spaces or control characters, no credentials in the URL.
 * (javascript:, data:, file:, ftp: and friends fail the scheme check.)
 */
export function isSafeSourceUrl(value: string): boolean {
  return !hasSpaceOrControlCharacter(value) && SOURCE_URL_PATTERN.test(value);
}

export const sourceUrlSchema = z
  .string()
  .trim()
  .max(SOURCE_URL_MAX, `Link must be at most ${SOURCE_URL_MAX} characters.`)
  .refine(isSafeSourceUrl, "Enter a full web address starting with https:// (or http://).");

export const genreNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a genre name.")
  .max(GENRE_NAME_MAX, `Genre name must be at most ${GENRE_NAME_MAX} characters.`);

export const tagNameSchema = z
  .string()
  .trim()
  .min(1, "A tag cannot be empty.")
  .max(TAG_NAME_MAX, `A tag must be at most ${TAG_NAME_MAX} characters.`);

// ───────── Requests ─────────
// .strict(): unknown keys are rejected (400). userId, id, createdAt... can never be set by a client.

const mediaFields = {
  title: titleSchema,
  mediaType: mediaTypeSchema,
  customTypeLabel: customTypeLabelSchema.nullable().optional(),
  description: descriptionSchema.nullable().optional(),
  releaseYear: releaseYearSchema.nullable().optional(),
  personalRating: ratingSchema.nullable().optional(),
  status: mediaStatusSchema.optional(),
  sourceUrl: sourceUrlSchema.nullable().optional(),
  personalNotes: notesSchema.nullable().optional(),
  genreIds: z.array(z.uuid()).max(MAX_GENRES_PER_MEDIA).optional(),
  tagNames: z.array(tagNameSchema).max(MAX_TAGS_PER_MEDIA).optional(),
};

const LABEL_ONLY_WITH_OTHER = {
  path: ["customTypeLabel"],
  message: "A custom type name only applies to the Other type.",
};

export const createMediaSchema = z
  .object(mediaFields)
  .strict()
  .refine(
    (value) => value.customTypeLabel == null || value.mediaType === "OTHER",
    LABEL_ONLY_WITH_OTHER,
  );
export type CreateMediaInput = z.infer<typeof createMediaSchema>;

/** PATCH: every field optional; title, type and status can be changed but not cleared. */
export const updateMediaSchema = z
  .object(mediaFields)
  .partial()
  .strict()
  .refine((value) => Object.keys(value).length > 0, "Send at least one field to change.")
  .refine(
    (value) =>
      value.customTypeLabel == null || value.mediaType === undefined || value.mediaType === "OTHER",
    LABEL_ONLY_WITH_OTHER,
  );
export type UpdateMediaInput = z.infer<typeof updateMediaSchema>;

export const createGenreSchema = z.object({ name: genreNameSchema }).strict();
export type CreateGenreInput = z.infer<typeof createGenreSchema>;

export const MEDIA_SORTS = [
  "recentlyAdded",
  "recentlyUpdated",
  "titleAsc",
  "ratingDesc",
  "ratingAsc",
] as const;
export const mediaSortSchema = z.enum(MEDIA_SORTS);
export type MediaSort = z.infer<typeof mediaSortSchema>;

/** `?type=ANIME&type=MANGA` arrives as an array, `?type=ANIME` as a single string: normalise to an array. */
const repeatable = <T extends z.ZodType>(item: T) =>
  z.preprocess(
    (value) => (value === undefined ? undefined : Array.isArray(value) ? value : [value]),
    z.array(item).max(20).optional(),
  );

/** GET /media. Unknown parameters are rejected, so a typo never silently returns unfiltered data. */
export const mediaListQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    type: repeatable(mediaTypeSchema),
    status: repeatable(mediaStatusSchema),
    genre: repeatable(z.uuid()),
    tag: repeatable(z.uuid()),
    sort: mediaSortSchema.default("recentlyAdded"),
    page: z.coerce.number().int().min(1).max(100_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
  })
  .strict();
export type MediaListQuery = z.infer<typeof mediaListQuerySchema>;

// ───────── Responses ─────────

export const genreRefSchema = z.object({ id: z.string(), name: z.string() });
export const tagRefSchema = z.object({ id: z.string(), name: z.string() });

/** One row of the library list. */
export const mediaCardSchema = z.object({
  id: z.string(),
  title: z.string(),
  mediaType: mediaTypeSchema,
  customTypeLabel: z.string().nullable(),
  status: mediaStatusSchema,
  personalRating: z.number().nullable(),
  releaseYear: z.number().nullable(),
  hasSourceUrl: z.boolean(),
  genres: z.array(genreRefSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type MediaCard = z.infer<typeof mediaCardSchema>;

/** The owner's full view of one title. */
export const mediaDetailSchema = mediaCardSchema.extend({
  description: z.string().nullable(),
  sourceUrl: z.string().nullable(),
  personalNotes: z.string().nullable(),
  tags: z.array(tagRefSchema),
});
export type MediaDetail = z.infer<typeof mediaDetailSchema>;

export const paginationMetaSchema = z.object({
  page: z.number(),
  pageSize: z.number(),
  total: z.number(),
  totalPages: z.number(),
});
export type PaginationMeta = z.infer<typeof paginationMetaSchema>;

export const mediaListResponseSchema = z.object({
  data: z.array(mediaCardSchema),
  meta: paginationMetaSchema,
});
export type MediaListResponse = z.infer<typeof mediaListResponseSchema>;

export const mediaResponseSchema = z.object({ data: z.object({ media: mediaDetailSchema }) });
export type MediaResponse = z.infer<typeof mediaResponseSchema>;

export const genreSchema = z.object({ id: z.string(), name: z.string(), isCustom: z.boolean() });
export type Genre = z.infer<typeof genreSchema>;
export const genresResponseSchema = z.object({ data: z.object({ genres: z.array(genreSchema) }) });
export const genreResponseSchema = z.object({ data: z.object({ genre: genreSchema }) });

export const tagWithCountSchema = z.object({
  id: z.string(),
  name: z.string(),
  usageCount: z.number(),
});
export type TagWithCount = z.infer<typeof tagWithCountSchema>;
export const tagsResponseSchema = z.object({
  data: z.object({ tags: z.array(tagWithCountSchema) }),
});
