import type { MediaCard, MediaDetail } from "@mythoshelf/contracts";
import { http, HttpResponse } from "msw";
import { server } from "./server";

export const GENRE_ACTION = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
export const GENRE_DRAMA = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
export const TAG_COMFORT = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
export const MEDIA_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";

export const genreList = [
  { id: GENRE_ACTION, name: "Action", isCustom: false },
  { id: GENRE_DRAMA, name: "Drama", isCustom: false },
];

export const tagList = [{ id: TAG_COMFORT, name: "comfort", usageCount: 2 }];

export function card(overrides: Partial<MediaCard> = {}): MediaCard {
  return {
    id: MEDIA_ID,
    title: "Spirited Away",
    mediaType: "MOVIE",
    customTypeLabel: null,
    status: "COMPLETED",
    personalRating: 9.5,
    releaseYear: 2001,
    hasSourceUrl: false,
    genres: [{ id: GENRE_DRAMA, name: "Drama" }],
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    ...overrides,
  };
}

export function detail(overrides: Partial<MediaDetail> = {}): MediaDetail {
  return {
    ...card(),
    description: "A girl in a bathhouse for spirits.",
    sourceUrl: null,
    personalNotes: null,
    tags: [],
    ...overrides,
  };
}

export function listBody(
  items: MediaCard[],
  meta: Partial<{ page: number; totalPages: number; total: number }> = {},
) {
  return {
    data: items,
    meta: { page: 1, pageSize: 20, total: items.length, totalPages: 1, ...meta },
  };
}

/**
 * A fake library server. `requests` records the query string of every list call, so tests can check
 * exactly what the page asked the server for.
 */
export function libraryServer(
  items: MediaCard[] = [card()],
  meta: Parameters<typeof listBody>[1] = {},
) {
  const requests: URLSearchParams[] = [];
  server.use(
    http.get("*/api/v1/media", ({ request }) => {
      requests.push(new URL(request.url).searchParams);
      return HttpResponse.json(listBody(items, meta));
    }),
    http.get("*/api/v1/genres", () => HttpResponse.json({ data: { genres: genreList } })),
    http.get("*/api/v1/tags", () => HttpResponse.json({ data: { tags: tagList } })),
  );
  return { requests, last: () => requests[requests.length - 1] };
}
