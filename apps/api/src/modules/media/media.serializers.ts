import type { MediaCard, MediaDetail } from "@mythoshelf/contracts";

type MediaRow = {
  id: string;
  title: string;
  mediaType: MediaCard["mediaType"];
  customTypeLabel: string | null;
  description: string | null;
  releaseYear: number | null;
  personalRating: { toNumber(): number } | null; // Prisma's Decimal (decimal.js)
  status: MediaCard["status"];
  sourceUrl: string | null;
  personalNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
  genres: Array<{ genre: { id: string; name: string } }>;
};

type TagLinks = { tags: Array<{ tag: { id: string; name: string } }> };

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

/**
 * Explicit allow-lists: `userId` and any column added later never leaves the server unless it is added here.
 * The rating becomes a plain number (or null, never 0) because JSON has no Decimal.
 */
export function toMediaCard(row: MediaRow): MediaCard {
  return {
    id: row.id,
    title: row.title,
    mediaType: row.mediaType,
    customTypeLabel: row.customTypeLabel,
    status: row.status,
    personalRating: row.personalRating === null ? null : row.personalRating.toNumber(),
    releaseYear: row.releaseYear,
    hasSourceUrl: row.sourceUrl !== null,
    genres: row.genres.map(({ genre }) => ({ id: genre.id, name: genre.name })).sort(byName),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toMediaDetail(row: MediaRow & TagLinks): MediaDetail {
  return {
    ...toMediaCard(row),
    description: row.description,
    sourceUrl: row.sourceUrl,
    personalNotes: row.personalNotes,
    tags: row.tags.map(({ tag }) => ({ id: tag.id, name: tag.name })).sort(byName),
  };
}
