import { useQueryClient } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router";
import { updatePreferences } from "../../api/preferences";
import type { SessionData } from "../../api/auth";
import { Button } from "../../components/ui/Button";
import { SelectField } from "../../components/ui/SelectField";
import { useToast } from "../../components/ui/toast-context";
import { PageLoading } from "../auth/PageLoading";
import { sessionKeys, useSession } from "../auth/session";
import { DEFAULT_QUERY, hasActiveFilters, queryFromSearch, searchFromQuery } from "./filters";
import { SORT_OPTIONS, STATUS_ORDER, TYPE_OPTIONS, statusLabel } from "./labels";
import { MediaRow, MediaTile } from "./MediaItems";
import { useGenres, useMediaList, useTags } from "./queries";
import type { LibraryQuery } from "../../api/media";

type View = "GRID" | "LIST";

export function LibraryPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = queryFromSearch(searchParams); // the address bar is the single source of truth
  const list = useMediaList(query);
  const genres = useGenres();
  const tags = useTags();
  const session = useSession();
  const queryClient = useQueryClient();
  const toast = useToast();

  const view: View = session.data?.preferences.defaultLibraryView ?? "GRID";

  /** Change some filters. Any change except paging goes back to page 1. */
  const change = (patch: Partial<LibraryQuery>) => {
    const next = { ...query, page: 1, ...patch };
    setSearchParams(searchFromQuery(next));
  };

  const chooseView = async (next: View) => {
    if (next === view || !session.data) return;
    const previous = session.data;
    // Optimistic: switch at once, put it back if the server says no.
    queryClient.setQueryData<SessionData>(sessionKeys.me, {
      ...previous,
      preferences: { ...previous.preferences, defaultLibraryView: next },
    });
    try {
      await updatePreferences({ defaultLibraryView: next });
    } catch {
      queryClient.setQueryData<SessionData>(sessionKeys.me, previous);
      toast.show("Couldn't save your view choice. Please try again.", "error");
    }
  };

  const filtersActive = hasActiveFilters(query);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Your library</h1>
        <Link
          to="/library/new"
          className="inline-flex items-center rounded-control bg-accent px-4 py-2 text-sm font-medium text-accent-ink hover:bg-accent-strong"
        >
          Add a title
        </Link>
      </div>

      <form
        role="search"
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const value = new FormData(event.currentTarget).get("q");
          change({ q: typeof value === "string" ? value.trim().slice(0, 100) : "" });
        }}
      >
        <div className="space-y-1.5">
          <label htmlFor="library-search" className="block text-sm font-medium">
            Search
          </label>
          {/* Uncontrolled and keyed by the saved search, so "Clear filters" and the back button reset it. */}
          <input
            key={query.q}
            id="library-search"
            name="q"
            type="search"
            maxLength={100}
            defaultValue={query.q}
            placeholder="Title, genre or tag"
            className="w-64 rounded-control border border-line bg-canvas px-3 py-2 text-ink"
          />
        </div>
        <Button type="submit" variant="secondary">
          Search
        </Button>
      </form>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <SelectField
          label="Type"
          value={query.type}
          onChange={(event) => change({ type: event.target.value })}
        >
          <option value="">All types</option>
          {TYPE_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Status"
          value={query.status}
          onChange={(event) => change({ status: event.target.value })}
        >
          <option value="">All statuses</option>
          {STATUS_ORDER.map((status) => (
            <option key={status} value={status}>
              {statusLabel(status)}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Genre"
          value={query.genre}
          onChange={(event) => change({ genre: event.target.value })}
        >
          <option value="">All genres</option>
          {genres.data?.map((genre) => (
            <option key={genre.id} value={genre.id}>
              {genre.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Tag"
          value={query.tag}
          onChange={(event) => change({ tag: event.target.value })}
        >
          <option value="">All tags</option>
          {tags.data?.map((tag) => (
            <option key={tag.id} value={tag.id}>
              {tag.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          label="Sort by"
          value={query.sort}
          onChange={(event) => change({ sort: event.target.value })}
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </SelectField>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-muted" aria-live="polite">
          {list.data
            ? `${list.data.meta.total} ${list.data.meta.total === 1 ? "title" : "titles"}`
            : ""}
        </p>
        <div className="flex items-center gap-2">
          {filtersActive && (
            <Button
              variant="secondary"
              onClick={() =>
                setSearchParams(searchFromQuery({ ...DEFAULT_QUERY, sort: query.sort }))
              }
            >
              Clear filters
            </Button>
          )}
          <div role="group" aria-label="Layout" className="flex gap-1">
            <Button
              variant="secondary"
              aria-pressed={view === "GRID"}
              onClick={() => void chooseView("GRID")}
            >
              Grid
            </Button>
            <Button
              variant="secondary"
              aria-pressed={view === "LIST"}
              onClick={() => void chooseView("LIST")}
            >
              List
            </Button>
          </div>
        </div>
      </div>

      {list.isPending && <PageLoading label="Loading your library…" />}

      {list.isError && (
        <div role="alert" className="space-y-3">
          <p>Couldn't load your library.</p>
          <Button variant="secondary" onClick={() => void list.refetch()}>
            Retry
          </Button>
        </div>
      )}

      {list.data && list.data.data.length === 0 && (
        <div className="space-y-3 py-10 text-center">
          {filtersActive ? (
            <p>No titles match these filters.</p>
          ) : (
            <>
              <p>Your library is empty.</p>
              <Link to="/library/new" className="underline">
                Add your first title
              </Link>
            </>
          )}
        </div>
      )}

      {list.data && list.data.data.length > 0 && (
        <>
          {view === "GRID" ? (
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {list.data.data.map((media) => (
                <MediaTile key={media.id} media={media} />
              ))}
            </ul>
          ) : (
            <ul className="space-y-2">
              {list.data.data.map((media) => (
                <MediaRow key={media.id} media={media} />
              ))}
            </ul>
          )}

          {list.data.meta.totalPages > 1 && (
            <nav aria-label="Pages" className="flex items-center justify-center gap-4">
              <Button
                variant="secondary"
                disabled={query.page <= 1}
                onClick={() => change({ page: query.page - 1 })}
              >
                Previous
              </Button>
              <span className="text-sm">
                Page {list.data.meta.page} of {list.data.meta.totalPages}
              </span>
              <Button
                variant="secondary"
                disabled={query.page >= list.data.meta.totalPages}
                onClick={() => change({ page: query.page + 1 })}
              >
                Next
              </Button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}
