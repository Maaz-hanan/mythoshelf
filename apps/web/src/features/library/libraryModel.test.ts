import { describe, expect, it } from "vitest";
import { detail, GENRE_ACTION, GENRE_DRAMA, TAG_COMFORT } from "../../test/libraryFixtures";
import { DEFAULT_QUERY, hasActiveFilters, queryFromSearch, searchFromQuery } from "./filters";
import { emptyFormValues, mediaFormSchema, toPayload, valuesFromDetail } from "./formModel";
import { formatRating, statusLabel, typeLabel } from "./labels";

describe("labels", () => {
  it("words 'in progress' by media type", () => {
    expect(statusLabel("IN_PROGRESS", "ANIME")).toBe("Watching");
    expect(statusLabel("IN_PROGRESS", "MANGA")).toBe("Reading");
    expect(statusLabel("IN_PROGRESS", "OTHER")).toBe("In progress");
    expect(statusLabel("IN_PROGRESS")).toBe("In progress");
    expect(statusLabel("ON_HOLD", "MOVIE")).toBe("On hold");
  });
  it("uses the custom name only for Other", () => {
    expect(typeLabel("OTHER", "Board game")).toBe("Board game");
    expect(typeLabel("OTHER", null)).toBe("Other");
    expect(typeLabel("MOVIE", "Board game")).toBe("Movie");
  });
  it("does not show unrated as zero", () => {
    expect(formatRating(null)).toBe("Not rated");
    expect(formatRating(0)).toBe("★ 0");
  });
});

describe("filters in the address", () => {
  it("reads valid values and drops invalid ones", () => {
    const query = queryFromSearch(
      new URLSearchParams(
        `q=%20hi%20&type=ANIME&status=NOPE&genre=${GENRE_ACTION}&tag=x&sort=titleAsc&page=3`,
      ),
    );
    expect(query).toEqual({
      ...DEFAULT_QUERY,
      q: "hi",
      type: "ANIME",
      genre: GENRE_ACTION,
      sort: "titleAsc",
      page: 3,
    });
  });
  it("falls back to page 1 for nonsense pages", () => {
    for (const page of ["0", "-1", "1.5", "abc", "100001"]) {
      expect(queryFromSearch(new URLSearchParams({ page })).page).toBe(1);
    }
  });
  it("round-trips and leaves defaults out of the address", () => {
    expect(searchFromQuery(DEFAULT_QUERY).toString()).toBe("");
    const query = { ...DEFAULT_QUERY, type: "MANGA", page: 2 };
    expect(queryFromSearch(searchFromQuery(query))).toEqual(query);
  });
  it("knows when a filter is active (sort and page are not filters)", () => {
    expect(hasActiveFilters({ ...DEFAULT_QUERY, sort: "titleAsc", page: 4 })).toBe(false);
    expect(hasActiveFilters({ ...DEFAULT_QUERY, tag: TAG_COMFORT })).toBe(true);
  });
});

describe("form model", () => {
  it("turns form text into the request body", () => {
    const payload = toPayload({
      ...emptyFormValues,
      title: "  Akira ",
      mediaType: "OTHER",
      customTypeLabel: " Board game ",
      personalRating: " 8.5 ",
      releaseYear: "1988",
      genreIds: [GENRE_DRAMA],
    });
    expect(payload).toMatchObject({
      title: "Akira",
      customTypeLabel: "Board game",
      personalRating: 8.5,
      releaseYear: 1988,
      description: null,
      genreIds: [GENRE_DRAMA],
    });
  });
  it("sends rating 0 as 0 (not as 'unrated') and empty as null", () => {
    expect(toPayload({ ...emptyFormValues, title: "x", personalRating: "0" }).personalRating).toBe(
      0,
    );
    expect(
      toPayload({ ...emptyFormValues, title: "x", personalRating: "" }).personalRating,
    ).toBeNull();
  });
  it("drops the custom type name unless the type is Other", () => {
    expect(
      toPayload({ ...emptyFormValues, title: "x", customTypeLabel: "Old" }).customTypeLabel,
    ).toBeNull();
  });
  it("round-trips a saved title through the form", () => {
    const media = detail({ personalRating: 7, tags: [{ id: TAG_COMFORT, name: "comfort" }] });
    const values = valuesFromDetail(media);
    expect(values).toMatchObject({
      title: "Spirited Away",
      personalRating: "7",
      tagNames: ["comfort"],
    });
    expect(toPayload(values)).toMatchObject({ title: "Spirited Away", personalRating: 7 });
  });
  it("rejects what the server would reject", () => {
    const bad = (patch: object) =>
      mediaFormSchema.safeParse({ ...emptyFormValues, title: "x", ...patch }).success;
    expect(bad({})).toBe(true);
    expect(bad({ title: "   " })).toBe(false);
    expect(bad({ personalRating: "10.5" })).toBe(false);
    expect(bad({ personalRating: "1e1" })).toBe(false);
    expect(bad({ personalRating: "8,5" })).toBe(false);
    expect(bad({ releaseYear: "1700" })).toBe(false);
    expect(bad({ releaseYear: "20x4" })).toBe(false);
    expect(bad({ sourceUrl: "javascript:alert(1)" })).toBe(false);
    expect(bad({ sourceUrl: "https://example.com/a" })).toBe(true);
  });
});
