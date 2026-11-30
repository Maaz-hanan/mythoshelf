import {
  isSafeSourceUrl,
  mediaStatusSchema,
  mediaTypeSchema,
  ratingSchema,
  releaseYearSchema,
  titleSchema,
  type CreateMediaInput,
  type MediaDetail,
  type MediaStatus,
  type MediaType,
} from "@mythoshelf/contracts";
import { z } from "zod";

/** What the form holds. Everything the user types is text; numbers become numbers in toPayload. */
export type MediaFormValues = {
  title: string;
  mediaType: MediaType;
  customTypeLabel: string;
  status: MediaStatus;
  personalRating: string;
  releaseYear: string;
  description: string;
  sourceUrl: string;
  personalNotes: string;
  genreIds: string[];
  tagNames: string[];
};

export const FORM_FIELDS = [
  "title",
  "mediaType",
  "customTypeLabel",
  "status",
  "personalRating",
  "releaseYear",
  "description",
  "sourceUrl",
  "personalNotes",
  "genreIds",
  "tagNames",
] as const;

const RATING_TEXT = /^\d{1,2}(\.\d)?$/; // "8", "8.5", "10": no "1e1", no "8,5"
const YEAR_TEXT = /^\d{4}$/;

/** The same field rules as the server (from @mythoshelf/contracts), applied to the text the user typed. */
export const mediaFormSchema = z.object({
  title: titleSchema,
  mediaType: mediaTypeSchema,
  customTypeLabel: z.string().trim().max(40, "Use at most 40 characters."),
  status: mediaStatusSchema,
  personalRating: z
    .string()
    .trim()
    .refine(
      (value) =>
        value === "" || (RATING_TEXT.test(value) && ratingSchema.safeParse(Number(value)).success),
      "Use a number from 0 to 10 with at most one decimal, or leave it empty.",
    ),
  releaseYear: z
    .string()
    .trim()
    .refine(
      (value) =>
        value === "" ||
        (YEAR_TEXT.test(value) && releaseYearSchema.safeParse(Number(value)).success),
      "Enter a year between 1888 and 2100, or leave it empty.",
    ),
  description: z.string().trim().max(5000, "Use at most 5000 characters."),
  sourceUrl: z
    .string()
    .trim()
    .max(2048, "Use at most 2048 characters.")
    .refine(
      (value) => value === "" || isSafeSourceUrl(value),
      "Enter a full web address starting with https:// (or http://).",
    ),
  personalNotes: z.string().trim().max(10000, "Use at most 10000 characters."),
  genreIds: z.array(z.string()).max(20, "Choose at most 20 genres."),
  tagNames: z.array(z.string()).max(20, "Use at most 20 tags."),
});

export const emptyFormValues: MediaFormValues = {
  title: "",
  mediaType: "MOVIE",
  customTypeLabel: "",
  status: "PLANNED",
  personalRating: "",
  releaseYear: "",
  description: "",
  sourceUrl: "",
  personalNotes: "",
  genreIds: [],
  tagNames: [],
};

export function valuesFromDetail(media: MediaDetail): MediaFormValues {
  return {
    title: media.title,
    mediaType: media.mediaType,
    customTypeLabel: media.customTypeLabel ?? "",
    status: media.status,
    personalRating: media.personalRating === null ? "" : String(media.personalRating),
    releaseYear: media.releaseYear === null ? "" : String(media.releaseYear),
    description: media.description ?? "",
    sourceUrl: media.sourceUrl ?? "",
    personalNotes: media.personalNotes ?? "",
    genreIds: media.genres.map((genre) => genre.id),
    tagNames: media.tags.map((tag) => tag.name),
  };
}

/**
 * Form text -> the request body. Empty text becomes null ("nothing"), numbers become numbers, and a custom
 * type name is only sent for the Other type. The same body works for create (POST) and edit (PATCH): an edit
 * sends the whole form, so the saved title always equals what the form showed.
 */
export function toPayload(values: MediaFormValues): CreateMediaInput {
  const text = (value: string) => (value.trim() === "" ? null : value.trim());
  const number = (value: string) => (value.trim() === "" ? null : Number(value.trim()));
  return {
    title: values.title.trim(),
    mediaType: values.mediaType,
    customTypeLabel: values.mediaType === "OTHER" ? text(values.customTypeLabel) : null,
    status: values.status,
    personalRating: number(values.personalRating),
    releaseYear: number(values.releaseYear),
    description: text(values.description),
    sourceUrl: text(values.sourceUrl),
    personalNotes: text(values.personalNotes),
    genreIds: values.genreIds,
    tagNames: values.tagNames,
  };
}
