import { isSafeSourceUrl } from "@mythoshelf/contracts";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { ApiError } from "../../api/client";
import { deleteMedia } from "../../api/media";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { useToast } from "../../components/ui/toast-context";
import { PageLoading } from "../auth/PageLoading";
import { formatRating, statusLabel, typeLabel } from "./labels";
import { libraryKeys, useMediaDetail } from "./queries";

/** /library/:id */
export function MediaDetailPage() {
  const { id = "" } = useParams();
  const detail = useMediaDetail(id);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (detail.isPending) return <PageLoading />;
  if (detail.isError) {
    const notFound = detail.error instanceof ApiError && detail.error.status === 404;
    return (
      <div className="space-y-3">
        <p role="alert">
          {notFound ? "That title doesn't exist in your library." : "Couldn't load this title."}
        </p>
        {!notFound && (
          <Button variant="secondary" onClick={() => void detail.refetch()}>
            Retry
          </Button>
        )}
        <div>
          <Link to="/library" className="underline">
            Back to your library
          </Link>
        </div>
      </div>
    );
  }
  const media = detail.data;

  const remove = async () => {
    setDeleting(true);
    try {
      await deleteMedia(media.id);
      queryClient.removeQueries({ queryKey: libraryKeys.detail(media.id) });
      await queryClient.invalidateQueries({ queryKey: libraryKeys.all });
      toast.show(`Deleted “${media.title}”.`);
      void navigate("/library");
    } catch {
      toast.show("Couldn't delete this title. Please try again.", "error");
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <Link to="/library" className="text-sm text-ink-muted underline">
        ← Back to your library
      </Link>

      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">{media.title}</h1>
        <p className="text-ink-muted">
          {typeLabel(media.mediaType, media.customTypeLabel)}
          {media.releaseYear !== null && ` · ${media.releaseYear}`} ·{" "}
          {statusLabel(media.status, media.mediaType)} · {formatRating(media.personalRating)}
        </p>
      </div>

      <Card className="space-y-4">
        {media.genres.length > 0 && (
          <section>
            <h2 className="text-sm font-medium">Genres</h2>
            <p>{media.genres.map((genre) => genre.name).join(", ")}</p>
          </section>
        )}
        {media.tags.length > 0 && (
          <section>
            <h2 className="text-sm font-medium">Tags</h2>
            <p>{media.tags.map((tag) => tag.name).join(", ")}</p>
          </section>
        )}
        {media.description && (
          <section>
            <h2 className="text-sm font-medium">Description</h2>
            <p className="whitespace-pre-wrap">{media.description}</p>
          </section>
        )}
        {media.sourceUrl && (
          <section>
            <h2 className="text-sm font-medium">Source</h2>
            {/* Only http(s) links become clickable; anything else is shown as plain text. */}
            {isSafeSourceUrl(media.sourceUrl) ? (
              <a
                href={media.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="break-all underline"
              >
                {media.sourceUrl}
              </a>
            ) : (
              <p className="break-all">{media.sourceUrl}</p>
            )}
          </section>
        )}
        {media.personalNotes && (
          <section>
            <h2 className="text-sm font-medium">Your notes</h2>
            <p className="whitespace-pre-wrap">{media.personalNotes}</p>
          </section>
        )}
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <Link
          to={`/library/${media.id}/edit`}
          className="inline-flex items-center rounded-control bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-strong"
        >
          Edit
        </Link>
        {confirming ? (
          <>
            <span role="alert" className="text-sm">
              Delete “{media.title}” for good?
            </span>
            <Button onClick={() => void remove()} disabled={deleting}>
              {deleting ? "Deleting…" : "Yes, delete"}
            </Button>
            <Button variant="secondary" onClick={() => setConfirming(false)} disabled={deleting}>
              Keep it
            </Button>
          </>
        ) : (
          <Button variant="secondary" onClick={() => setConfirming(true)}>
            Delete
          </Button>
        )}
      </div>
    </div>
  );
}
