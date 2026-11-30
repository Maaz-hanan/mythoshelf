import { MEDIA_SORTS, MEDIA_STATUSES, MEDIA_TYPES } from "@mythoshelf/contracts";
import type { LibraryQuery } from "../../api/media";

export const DEFAULT_QUERY: LibraryQuery = {
  q: "",
  type: "",
  status: "",
  genre: "",
  tag: "",
  sort: "recentlyAdded",
  page: 1,
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const oneOf = (allowed: readonly string[], value: string | null) =>
  value !== null && allowed.includes(value) ? value : "";

/**
 * The address bar is the single source of truth for filters (so reload, back button and shared links work).
 * Anything unrecognised is ignored instead of sent to the server, which would answer 400.
 */
export function queryFromSearch(params: URLSearchParams): LibraryQuery {
  const genre = params.get("genre");
  const tag = params.get("tag");
  const page = Number(params.get("page"));
  const sort = params.get("sort");
  return {
    q: (params.get("q") ?? "").trim().slice(0, 100),
    type: oneOf(MEDIA_TYPES, params.get("type")),
    status: oneOf(MEDIA_STATUSES, params.get("status")),
    genre: genre && UUID_PATTERN.test(genre) ? genre : "",
    tag: tag && UUID_PATTERN.test(tag) ? tag : "",
    sort: sort && (MEDIA_SORTS as readonly string[]).includes(sort) ? sort : DEFAULT_QUERY.sort,
    page: Number.isInteger(page) && page >= 1 && page <= 100_000 ? page : 1,
  };
}

/** Only values that differ from the defaults go into the address, so a clean library has a clean URL. */
export function searchFromQuery(query: LibraryQuery): URLSearchParams {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.type) params.set("type", query.type);
  if (query.status) params.set("status", query.status);
  if (query.genre) params.set("genre", query.genre);
  if (query.tag) params.set("tag", query.tag);
  if (query.sort !== DEFAULT_QUERY.sort) params.set("sort", query.sort);
  if (query.page !== 1) params.set("page", String(query.page));
  return params;
}

export function hasActiveFilters(query: LibraryQuery): boolean {
  return Boolean(query.q || query.type || query.status || query.genre || query.tag);
}
