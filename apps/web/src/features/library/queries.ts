import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { listGenres } from "../../api/genres";
import { getMedia, listMedia, type LibraryQuery } from "../../api/media";
import { listTags } from "../../api/tags";

/** All library data lives under "library", so one invalidate refreshes lists, details, genres and tags. */
export const libraryKeys = {
  all: ["library"] as const,
  list: (query: LibraryQuery) => ["library", "list", query] as const,
  detail: (id: string) => ["library", "detail", id] as const,
  genres: ["library", "genres"] as const,
  tags: ["library", "tags"] as const,
};

export function useMediaList(query: LibraryQuery) {
  return useQuery({
    queryKey: libraryKeys.list(query),
    queryFn: () => listMedia(query),
    placeholderData: keepPreviousData, // keep showing the old page while the next one loads
  });
}

export function useMediaDetail(id: string) {
  return useQuery({ queryKey: libraryKeys.detail(id), queryFn: () => getMedia(id) });
}

export function useGenres() {
  return useQuery({ queryKey: libraryKeys.genres, queryFn: listGenres, staleTime: 5 * 60_000 });
}

export function useTags() {
  return useQuery({ queryKey: libraryKeys.tags, queryFn: listTags, staleTime: 60_000 });
}
