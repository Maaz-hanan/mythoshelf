import { z } from "zod";

export const VISIBILITIES = ["PRIVATE", "PUBLIC"] as const;
export const visibilitySchema = z.enum(VISIBILITIES);
export type Visibility = z.infer<typeof visibilitySchema>;

export const MEDIA_TYPES = ["MOVIE", "TV_SHOW", "ANIME", "MANGA", "MANHWA", "OTHER"] as const;
export const mediaTypeSchema = z.enum(MEDIA_TYPES);
export type MediaType = z.infer<typeof mediaTypeSchema>;

export const MEDIA_STATUSES = ["PLANNED", "IN_PROGRESS", "ON_HOLD", "COMPLETED", "DROPPED"] as const;
export const mediaStatusSchema = z.enum(MEDIA_STATUSES);
export type MediaStatus = z.infer<typeof mediaStatusSchema>;

export const LIBRARY_VIEWS = ["GRID", "LIST"] as const;
export const libraryViewSchema = z.enum(LIBRARY_VIEWS);
export type LibraryView = z.infer<typeof libraryViewSchema>;
