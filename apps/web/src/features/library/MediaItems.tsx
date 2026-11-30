import type { MediaCard as MediaCardData } from "@mythoshelf/contracts";
import { Link } from "react-router";
import { formatRating, statusLabel, typeLabel } from "./labels";

const MAX_GENRES_SHOWN = 3;

function genreSummary(media: MediaCardData): string {
  const names = media.genres.map((genre) => genre.name);
  const shown = names.slice(0, MAX_GENRES_SHOWN).join(", ");
  const extra = names.length - MAX_GENRES_SHOWN;
  return extra > 0 ? `${shown} +${extra}` : shown;
}

/** One title in the grid view. (Posters arrive in Stage 3; until then a letter stands in.) */
export function MediaTile({ media }: { media: MediaCardData }) {
  return (
    <li>
      <Link
        to={`/library/${media.id}`}
        className="flex h-full flex-col gap-3 rounded-card border border-line bg-surface p-4 shadow-card hover:bg-surface-raised"
      >
        <span
          aria-hidden="true"
          className="flex aspect-[2/3] items-center justify-center rounded-control bg-surface-raised text-4xl font-semibold text-ink-muted"
        >
          {media.title.charAt(0).toUpperCase()}
        </span>
        <span className="font-medium">{media.title}</span>
        <span className="text-sm text-ink-muted">
          {typeLabel(media.mediaType, media.customTypeLabel)} ·{" "}
          {statusLabel(media.status, media.mediaType)}
        </span>
        <span className="text-sm">{formatRating(media.personalRating)}</span>
        {media.genres.length > 0 && (
          <span className="text-sm text-ink-muted">{genreSummary(media)}</span>
        )}
      </Link>
    </li>
  );
}

/** One title in the list view. */
export function MediaRow({ media }: { media: MediaCardData }) {
  return (
    <li>
      <Link
        to={`/library/${media.id}`}
        className="flex flex-wrap items-baseline gap-x-4 gap-y-1 rounded-card border border-line bg-surface px-4 py-3 hover:bg-surface-raised"
      >
        <span className="min-w-0 flex-1 basis-48 font-medium">{media.title}</span>
        <span className="text-sm text-ink-muted">
          {typeLabel(media.mediaType, media.customTypeLabel)} ·{" "}
          {statusLabel(media.status, media.mediaType)}
        </span>
        <span className="text-sm">{formatRating(media.personalRating)}</span>
        {media.genres.length > 0 && (
          <span className="text-sm text-ink-muted">{genreSummary(media)}</span>
        )}
      </Link>
    </li>
  );
}
