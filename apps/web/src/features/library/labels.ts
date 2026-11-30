import type { MediaStatus, MediaType } from "@mythoshelf/contracts";

const TYPE_LABELS: Record<MediaType, string> = {
  MOVIE: "Movie",
  TV_SHOW: "TV show",
  ANIME: "Anime",
  MANGA: "Manga",
  MANHWA: "Manhwa",
  OTHER: "Other",
};

export const TYPE_OPTIONS = (Object.keys(TYPE_LABELS) as MediaType[]).map((value) => ({
  value,
  label: TYPE_LABELS[value],
}));

/** "Other" titles can carry their own name ("Board game"). */
export function typeLabel(type: MediaType, customTypeLabel?: string | null): string {
  return type === "OTHER" && customTypeLabel ? customTypeLabel : TYPE_LABELS[type];
}

/** "In progress" reads naturally as a verb for each kind of media (PRD: Watching / Reading). */
export function statusLabel(status: MediaStatus, type?: MediaType): string {
  switch (status) {
    case "PLANNED":
      return "Planned";
    case "ON_HOLD":
      return "On hold";
    case "COMPLETED":
      return "Completed";
    case "DROPPED":
      return "Dropped";
    case "IN_PROGRESS":
      if (type === "MOVIE" || type === "TV_SHOW" || type === "ANIME") return "Watching";
      if (type === "MANGA" || type === "MANHWA") return "Reading";
      return "In progress";
  }
}

export const STATUS_ORDER: MediaStatus[] = [
  "PLANNED",
  "IN_PROGRESS",
  "ON_HOLD",
  "COMPLETED",
  "DROPPED",
];

export const SORT_OPTIONS = [
  { value: "recentlyAdded", label: "Recently added" },
  { value: "recentlyUpdated", label: "Recently updated" },
  { value: "titleAsc", label: "Title A to Z" },
  { value: "ratingDesc", label: "Rating, high to low" },
  { value: "ratingAsc", label: "Rating, low to high" },
] as const;

/** Unrated is not zero: say so in words. */
export function formatRating(rating: number | null): string {
  return rating === null ? "Not rated" : `★ ${rating}`;
}
