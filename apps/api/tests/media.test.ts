import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  apiErrorBodySchema,
  mediaDetailSchema,
  mediaListResponseSchema,
} from "@mythoshelf/contracts";
import { createApp } from "../src/app";
import { prisma } from "../src/database/prisma";
import {
  ORIGIN,
  asUser,
  createTitle,
  ensureGenres,
  genreId,
  pause,
  registerAgent,
  resetUsers,
} from "./helpers";

beforeAll(ensureGenres);
beforeEach(resetUsers);
afterAll(async () => {
  await resetUsers();
  await prisma.$disconnect();
});

const errorCode = (body: unknown) => apiErrorBodySchema.parse(body).error.code;

describe("access control", () => {
  it("answers anonymous requests with 401", async () => {
    for (const path of ["/media", "/genres", "/tags"]) {
      const res = await request(createApp()).get(`/api/v1${path}`);
      expect(res.status, path).toBe(401);
      expect(errorCode(res.body)).toBe("UNAUTHENTICATED");
    }
  });

  it("refuses writes that lack the CSRF token", async () => {
    const me = await registerAgent();
    const res = await me.agent
      .post("/api/v1/media")
      .set("Origin", ORIGIN) // right origin, but no X-CSRF-Token
      .send({ title: "Sneaky", mediaType: "MOVIE" });

    expect(res.status).toBe(403);
    expect(errorCode(res.body)).toBe("CSRF_INVALID");
    expect(await prisma.media.count()).toBe(0);
  });
});

describe("POST /media", () => {
  it("creates a title from just a title and a type", async () => {
    const me = await registerAgent();

    const res = await asUser(me).post("/media", { title: "  Spirited Away  ", mediaType: "MOVIE" });

    expect(res.status).toBe(201);
    const media = mediaDetailSchema.parse(res.body.data.media);
    expect(media.title).toBe("Spirited Away"); // trimmed
    expect(media.status).toBe("PLANNED");
    expect(media.personalRating).toBeNull(); // unrated is null, never 0
    expect(media.genres).toEqual([]);
    expect(media.tags).toEqual([]);
    expect(media.sourceUrl).toBeNull();
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(JSON.stringify(res.body)).not.toContain("userId");
  });

  it("stores every optional field, links genres and tags, and de-duplicates both", async () => {
    const me = await registerAgent();
    const action = await genreId("Action");
    const drama = await genreId("Drama");

    const res = await asUser(me).post("/media", {
      title: "Cowboy Bebop",
      mediaType: "ANIME",
      description: "Space bounty hunters.",
      releaseYear: 1998,
      personalRating: 8.5,
      status: "IN_PROGRESS",
      sourceUrl: "https://example.com/watch?id=1",
      personalNotes: "Great jazz.",
      genreIds: [action, drama, action],
      tagNames: ["Rewatch", "  favourite  ", "REWATCH"],
    });

    expect(res.status).toBe(201);
    const media = mediaDetailSchema.parse(res.body.data.media);
    expect(media).toMatchObject({
      description: "Space bounty hunters.",
      releaseYear: 1998,
      personalRating: 8.5,
      status: "IN_PROGRESS",
      sourceUrl: "https://example.com/watch?id=1",
      personalNotes: "Great jazz.",
      hasSourceUrl: true,
    });
    expect(media.genres.map((g) => g.name)).toEqual(["Action", "Drama"]);
    expect(media.tags.map((t) => t.name)).toEqual(["favourite", "Rewatch"]); // "REWATCH" was the same tag
  });

  const valid = { title: "Valid title", mediaType: "MOVIE" };
  const invalidBodies: Array<[string, Record<string, unknown>]> = [
    ["empty title", { title: "" }],
    ["blank title", { title: "   " }],
    ["title too long", { title: "x".repeat(201) }],
    ["unknown type", { mediaType: "BOOK" }],
    ["rating above 10", { personalRating: 11 }],
    ["negative rating", { personalRating: -0.1 }],
    ["two decimals", { personalRating: 8.55 }],
    ["rating as text", { personalRating: "8" }],
    ["year before 1888", { releaseYear: 1887 }],
    ["year after 2100", { releaseYear: 2101 }],
    ["fractional year", { releaseYear: 2000.5 }],
    ["unknown status", { status: "WATCHING" }],
    ["description too long", { description: "x".repeat(5001) }],
    ["genre id that is not a uuid", { genreIds: ["nope"] }],
    ["custom label on a Movie", { customTypeLabel: "Comic" }],
    ["client-chosen owner", { userId: randomUUID() }],
    ["client-chosen id", { id: randomUUID() }],
    ["client-chosen createdAt", { createdAt: "2020-01-01T00:00:00Z" }],
    ["dates (not part of the product, decision S15)", { dateCompleted: "2020-01-01" }],
  ];

  it.each(invalidBodies)("rejects %s with 400 and creates nothing", async (_name, patch) => {
    const me = await registerAgent();

    const res = await asUser(me).post("/media", { ...valid, ...patch });

    expect(res.status).toBe(400);
    expect(errorCode(res.body)).toBe("VALIDATION_ERROR");
    expect(await prisma.media.count()).toBe(0);
  });

  it("keeps rating 0 and rating 10 (valid) apart from 'no rating'", async () => {
    const me = await registerAgent();

    const zero = await createTitle(me, { personalRating: 0 });
    const ten = await createTitle(me, { personalRating: 10 });
    const none = await createTitle(me, {});

    const ratings = await Promise.all(
      [zero, ten, none].map(
        async (t) => (await asUser(me).get(`/media/${t.id}`)).body.data.media.personalRating,
      ),
    );
    expect(ratings).toEqual([0, 10, null]);
  });

  it("accepts only safe http(s) source links", async () => {
    const me = await registerAgent();
    const bad = [
      "javascript:alert(1)",
      "data:text/html,hi",
      "file:///etc/passwd",
      "vbscript:x",
      "ftp://example.com",
      "//example.com",
      "example.com",
      "https://",
      "https:///path",
      "https:// spaced.com",
      "https://exa\tmple.com",
      "https://user:secret@example.com",
    ];
    for (const sourceUrl of bad) {
      const res = await asUser(me).post("/media", { ...valid, sourceUrl });
      expect(res.status, sourceUrl).toBe(400);
    }
    for (const sourceUrl of [
      "https://example.com",
      "http://example.com/a?b=c#d",
      "HTTPS://EXAMPLE.COM",
      "https://example.com:8080/x",
    ]) {
      const res = await asUser(me).post("/media", { ...valid, sourceUrl });
      expect(res.status, sourceUrl).toBe(201);
      expect(res.body.data.media.sourceUrl).toBe(sourceUrl); // stored as typed, not rewritten
    }
  });

  it("allows a custom type name only for the Other type", async () => {
    const me = await registerAgent();

    const res = await asUser(me).post("/media", {
      title: "Board game night",
      mediaType: "OTHER",
      customTypeLabel: "Board game",
    });

    expect(res.status).toBe(201);
    expect(res.body.data.media).toMatchObject({
      mediaType: "OTHER",
      customTypeLabel: "Board game",
    });
  });

  it("refuses genres that do not exist or belong to another user", async () => {
    const me = await registerAgent();
    const other = await registerAgent();
    const theirs = (await asUser(other).post("/genres", { name: "Private genre" })).body.data.genre
      .id as string;

    for (const id of [randomUUID(), theirs]) {
      const res = await asUser(me).post("/media", { ...valid, genreIds: [id] });
      expect(res.status).toBe(400);
      expect(res.body.error.details).toEqual([
        { path: "genreIds", message: "One or more genres do not exist." },
      ]);
    }
    expect(await prisma.media.count({ where: { userId: me.user.id } })).toBe(0);
  });

  it("accepts the caller's own custom genre", async () => {
    const me = await registerAgent();
    const mine = (await asUser(me).post("/genres", { name: "Cozy" })).body.data.genre.id as string;

    const res = await asUser(me).post("/media", { ...valid, genreIds: [mine] });

    expect(res.status).toBe(201);
    expect(res.body.data.media.genres).toEqual([{ id: mine, name: "Cozy" }]);
  });
});

describe("GET /media/:id", () => {
  it("returns the same record that creation returned", async () => {
    const me = await registerAgent();
    const created = await createTitle(me, {
      title: "Akira",
      mediaType: "MOVIE",
      tagNames: ["classic"],
    });

    const res = await asUser(me).get(`/media/${created.id}`);

    expect(res.status).toBe(200);
    expect(res.body.data.media).toEqual(created);
  });
});

describe("PATCH /media/:id", () => {
  it("changes only the fields that were sent", async () => {
    const me = await registerAgent();
    const action = await genreId("Action");
    const created = await createTitle(me, {
      title: "Old title",
      personalRating: 7,
      sourceUrl: "https://example.com",
      genreIds: [action],
      tagNames: ["keep"],
    });
    await pause();

    const res = await asUser(me).patch(`/media/${created.id}`, { title: "New title" });

    expect(res.status).toBe(200);
    const media = mediaDetailSchema.parse(res.body.data.media);
    expect(media.title).toBe("New title");
    expect(media.personalRating).toBe(7);
    expect(media.sourceUrl).toBe("https://example.com");
    expect(media.genres.map((g) => g.name)).toEqual(["Action"]);
    expect(media.tags.map((t) => t.name)).toEqual(["keep"]);
    expect(new Date(media.updatedAt).getTime()).toBeGreaterThan(
      new Date(created.updatedAt).getTime(),
    );
  });

  it("clears optional fields with null (and blank text)", async () => {
    const me = await registerAgent();
    const created = await createTitle(me, {
      description: "d",
      releaseYear: 2001,
      personalRating: 5,
      sourceUrl: "https://example.com",
      personalNotes: "n",
    });

    const res = await asUser(me).patch(`/media/${created.id}`, {
      description: "",
      releaseYear: null,
      personalRating: null,
      sourceUrl: null,
      personalNotes: null,
    });

    expect(res.status).toBe(200);
    expect(res.body.data.media).toMatchObject({
      description: null,
      releaseYear: null,
      personalRating: null,
      sourceUrl: null,
      personalNotes: null,
      hasSourceUrl: false,
    });
  });

  it("replaces genres and tags as a whole, and empty lists remove them", async () => {
    const me = await registerAgent();
    const [action, drama] = [await genreId("Action"), await genreId("Drama")];
    const created = await createTitle(me, { genreIds: [action], tagNames: ["a", "b"] });

    const swapped = await asUser(me).patch(`/media/${created.id}`, {
      genreIds: [drama],
      tagNames: ["c"],
    });
    expect(swapped.body.data.media.genres.map((g: { name: string }) => g.name)).toEqual(["Drama"]);
    expect(swapped.body.data.media.tags.map((t: { name: string }) => t.name)).toEqual(["c"]);

    const cleared = await asUser(me).patch(`/media/${created.id}`, { genreIds: [], tagNames: [] });
    expect(cleared.body.data.media.genres).toEqual([]);
    expect(cleared.body.data.media.tags).toEqual([]);
  });

  it("counts a genre-only change as an update", async () => {
    const me = await registerAgent();
    const created = await createTitle(me, {});
    await pause();

    const res = await asUser(me).patch(`/media/${created.id}`, {
      genreIds: [await genreId("Comedy")],
    });

    expect(new Date(res.body.data.media.updatedAt).getTime()).toBeGreaterThan(
      new Date(created.updatedAt).getTime(),
    );
  });

  it.each([
    ["an empty body", {}],
    ["a null title", { title: null }],
    ["a null type", { mediaType: null }],
    ["a null status", { status: null }],
    ["a bad rating", { personalRating: 10.5 }],
    ["a type change that keeps a custom label", { mediaType: "MOVIE", customTypeLabel: "X" }],
  ])("rejects %s", async (_name, body) => {
    const me = await registerAgent();
    const created = await createTitle(me, {
      title: "Stays",
      mediaType: "OTHER",
      customTypeLabel: "Thing",
    });

    const res = await asUser(me).patch(`/media/${created.id}`, body);

    expect(res.status).toBe(400);
    expect((await asUser(me).get(`/media/${created.id}`)).body.data.media.title).toBe("Stays");
  });

  it("drops the custom label when the type changes away from Other, and refuses one on a non-Other title", async () => {
    const me = await registerAgent();
    const created = await createTitle(me, { mediaType: "OTHER", customTypeLabel: "Board game" });

    const changed = await asUser(me).patch(`/media/${created.id}`, { mediaType: "MOVIE" });
    expect(changed.body.data.media).toMatchObject({ mediaType: "MOVIE", customTypeLabel: null });

    const label = await asUser(me).patch(`/media/${created.id}`, { customTypeLabel: "Nope" }); // type not sent: still a Movie
    expect(label.status).toBe(400);
  });
});

describe("ownership: nobody touches another user's titles", () => {
  it("answers 404 (not 403) for read, update and delete, and changes nothing", async () => {
    const owner = await registerAgent();
    const stranger = await registerAgent();
    const mine = await createTitle(owner, { title: "Mine" });

    const read = await asUser(stranger).get(`/media/${mine.id}`);
    const update = await asUser(stranger).patch(`/media/${mine.id}`, { title: "Hacked" });
    const remove = await asUser(stranger).del(`/media/${mine.id}`);

    for (const res of [read, update, remove]) {
      expect(res.status).toBe(404);
      expect(errorCode(res.body)).toBe("NOT_FOUND");
    }
    const after = await asUser(owner).get(`/media/${mine.id}`);
    expect(after.body.data.media.title).toBe("Mine");
  });

  it("keeps libraries apart in lists, filters and search", async () => {
    const owner = await registerAgent();
    const stranger = await registerAgent();
    const action = await genreId("Action");
    await createTitle(owner, { title: "Secret saga", genreIds: [action], tagNames: ["private"] });

    for (const query of ["", `?q=secret`, `?genre=${action}`, "?status=PLANNED", "?type=MOVIE"]) {
      const res = await asUser(stranger).get(`/media${query}`);
      expect(res.body.meta.total, query).toBe(0);
      expect(res.body.data, query).toEqual([]);
    }
  });

  it("does not let a client choose the owner of a new title", async () => {
    const owner = await registerAgent();
    const stranger = await registerAgent();

    const res = await asUser(stranger).post("/media", {
      title: "Planted",
      mediaType: "MOVIE",
      userId: owner.user.id,
    });

    expect(res.status).toBe(400);
    expect(await prisma.media.count({ where: { userId: owner.user.id } })).toBe(0);
  });

  it("gives each user their own tags even when the names match", async () => {
    const a = await registerAgent();
    const b = await registerAgent();
    const ta = await createTitle(a, { tagNames: ["shared name"] });
    const tb = await createTitle(b, { tagNames: ["shared name"] });

    expect(ta.tags[0]?.id).not.toBe(tb.tags[0]?.id);
  });

  it("answers 404 for ids that are not valid UUIDs or are unknown", async () => {
    const me = await registerAgent();

    expect((await asUser(me).get("/media/not-a-uuid")).status).toBe(404);
    expect((await asUser(me).get(`/media/${randomUUID()}`)).status).toBe(404);
    expect((await asUser(me).del("/media/not-a-uuid")).status).toBe(404);
  });
});

describe("DELETE /media/:id", () => {
  it("removes the title and its links, but keeps the genre and the tag", async () => {
    const me = await registerAgent();
    const action = await genreId("Action");
    const created = await createTitle(me, { genreIds: [action], tagNames: ["leftover"] });

    const res = await asUser(me).del(`/media/${created.id}`);

    expect(res.status).toBe(204);
    expect((await asUser(me).get(`/media/${created.id}`)).status).toBe(404);
    expect((await asUser(me).del(`/media/${created.id}`)).status).toBe(404);
    expect(await prisma.mediaGenre.count({ where: { mediaId: created.id } })).toBe(0);
    expect(await prisma.mediaTag.count({ where: { mediaId: created.id } })).toBe(0);
    expect(await prisma.genre.count({ where: { id: action } })).toBe(1);
    const tags = (await asUser(me).get("/tags")).body.data.tags;
    expect(tags).toEqual([expect.objectContaining({ name: "leftover", usageCount: 0 })]);
  });

  it("lets a user with titles in a custom genre delete the whole account", async () => {
    const me = await registerAgent();
    const mine = (await asUser(me).post("/genres", { name: "Mine only" })).body.data.genre
      .id as string;
    await createTitle(me, { genreIds: [mine], tagNames: ["x"] });

    const res = await asUser(me).del("/users/me").send({ password: me.account.password });

    expect(res.status).toBe(204);
    expect(await prisma.media.count()).toBe(0);
    expect(await prisma.genre.count({ where: { id: mine } })).toBe(0);
    expect(await prisma.tag.count()).toBe(0);
  });
});

describe("GET /media (list)", () => {
  /** Delta, Charlie, Bravo, Alpha is the creation order, so the default list is the reverse of it. */
  async function seedLibrary() {
    const me = await registerAgent();
    const action = await genreId("Action");
    const drama = await genreId("Drama");
    const alpha = await createTitle(me, {
      title: "Alpha",
      mediaType: "MOVIE",
      status: "COMPLETED",
      personalRating: 9,
      genreIds: [action],
      tagNames: ["classic"],
    });
    await pause();
    await createTitle(me, {
      title: "Bravo",
      mediaType: "ANIME",
      status: "IN_PROGRESS",
      personalRating: 7.5,
      genreIds: [action, drama],
      tagNames: ["rewatch"],
    });
    await pause();
    await createTitle(me, {
      title: "Charlie",
      mediaType: "MANGA",
      status: "PLANNED",
      genreIds: [drama],
    });
    await pause();
    await createTitle(me, {
      title: "Delta",
      mediaType: "MANGA",
      status: "COMPLETED",
      personalRating: 3,
      tagNames: ["classic", "rewatch"],
    });
    return { me, action, drama, alpha };
  }

  const titles = (body: { data: Array<{ title: string }> }) => body.data.map((m) => m.title);
  const list = async (me: Awaited<ReturnType<typeof registerAgent>>, query = "") => {
    const res = await asUser(me).get(`/media${query}`);
    expect(res.status, query).toBe(200);
    return mediaListResponseSchema.parse(res.body);
  };

  it("returns cards (no notes, no link) newest first, with paging details", async () => {
    const { me } = await seedLibrary();

    const body = await list(me);

    expect(titles(body)).toEqual(["Delta", "Charlie", "Bravo", "Alpha"]);
    expect(body.meta).toEqual({ page: 1, pageSize: 24, total: 4, totalPages: 1 });
    // Check the RAW response: parsing with Zod would silently drop any extra key and hide a leak.
    const raw = (await asUser(me).get("/media")).body.data[0] as Record<string, unknown>;
    expect(Object.keys(raw).sort()).toEqual([
      "createdAt",
      "customTypeLabel",
      "genres",
      "hasSourceUrl",
      "id",
      "mediaType",
      "personalRating",
      "releaseYear",
      "status",
      "title",
      "updatedAt",
    ]);
  });

  it("sorts by title, by rating (unrated last, both directions) and by last update", async () => {
    const { me, alpha } = await seedLibrary();

    expect(titles(await list(me, "?sort=titleAsc"))).toEqual([
      "Alpha",
      "Bravo",
      "Charlie",
      "Delta",
    ]);
    expect(titles(await list(me, "?sort=ratingDesc"))).toEqual([
      "Alpha",
      "Bravo",
      "Delta",
      "Charlie",
    ]);
    expect(titles(await list(me, "?sort=ratingAsc"))).toEqual([
      "Delta",
      "Bravo",
      "Alpha",
      "Charlie",
    ]);

    await pause();
    await asUser(me).patch(`/media/${alpha.id}`, { personalNotes: "touched" });
    expect(titles(await list(me, "?sort=recentlyUpdated"))[0]).toBe("Alpha");
  });

  it("filters by type, status, genre and tag (repeated values mean 'any of')", async () => {
    const { me, action, drama } = await seedLibrary();
    const tags = (await asUser(me).get("/tags")).body.data.tags as Array<{
      id: string;
      name: string;
    }>;
    const classic = tags.find((t) => t.name === "classic")?.id;

    expect(titles(await list(me, "?type=MANGA"))).toEqual(["Delta", "Charlie"]);
    expect(titles(await list(me, "?type=MANGA&type=ANIME"))).toEqual(["Delta", "Charlie", "Bravo"]);
    expect(titles(await list(me, "?status=COMPLETED"))).toEqual(["Delta", "Alpha"]);
    expect(titles(await list(me, `?genre=${action}`))).toEqual(["Bravo", "Alpha"]);
    expect(titles(await list(me, `?genre=${action}&genre=${drama}`))).toEqual([
      "Charlie",
      "Bravo",
      "Alpha",
    ]); // Bravo once
    expect(titles(await list(me, `?tag=${classic}`))).toEqual(["Delta", "Alpha"]);
  });

  it("combines different filters with AND", async () => {
    const { me, action } = await seedLibrary();

    expect(titles(await list(me, `?genre=${action}&status=COMPLETED`))).toEqual(["Alpha"]);
    expect(titles(await list(me, "?type=MANGA&status=COMPLETED"))).toEqual(["Delta"]);
    expect(titles(await list(me, "?type=MOVIE&status=PLANNED"))).toEqual([]);
  });

  it("searches title, genre name and tag name, ignoring case", async () => {
    const { me } = await seedLibrary();

    expect(titles(await list(me, "?q=ALP"))).toEqual(["Alpha"]);
    expect(titles(await list(me, "?q=action"))).toEqual(["Bravo", "Alpha"]);
    expect(titles(await list(me, "?q=REWATCH"))).toEqual(["Delta", "Bravo"]);
    expect(titles(await list(me, "?q=zzz"))).toEqual([]);
    expect(titles(await list(me, "?q=a&status=PLANNED"))).toEqual(["Charlie"]);
  });

  it("treats % and _ in a search as ordinary characters", async () => {
    // Prisma's `contains` does not escape LIKE wildcards (found by this very test); utils/search.ts does.
    const me = await registerAgent();
    await createTitle(me, { title: "100% Wolf Girl" });
    await createTitle(me, { title: "Plain" });
    await createTitle(me, { title: "a_b" });
    await createTitle(me, { title: "axb" });

    expect(titles(await list(me, "?q=%25"))).toEqual(["100% Wolf Girl"]);
    expect(titles(await list(me, "?q=_"))).toEqual(["a_b"]);
  });

  it("searches for a backslash instead of crashing", async () => {
    // Unescaped, a lone backslash ends the LIKE pattern with an escape character and PostgreSQL raises an error (500).
    const me = await registerAgent();
    await createTitle(me, { title: "back\\slash" });
    await createTitle(me, { title: "Plain" });

    expect(titles(await list(me, "?q=%5C"))).toEqual(["back\\slash"]);
  });

  it("pages without overlap and reports an empty page past the end", async () => {
    const { me } = await seedLibrary();

    const second = await list(me, "?pageSize=2&page=2");
    expect(titles(second)).toEqual(["Bravo", "Alpha"]);
    expect(second.meta).toEqual({ page: 2, pageSize: 2, total: 4, totalPages: 2 });

    const beyond = await list(me, "?pageSize=2&page=3");
    expect(beyond.data).toEqual([]);
    expect(beyond.meta.total).toBe(4);
  });

  it.each([
    ["a page size over 50", "?pageSize=51"],
    ["page 0", "?page=0"],
    ["an unknown sort", "?sort=magic"],
    ["an unknown type", "?type=BOOK"],
    ["a genre that is not a uuid", "?genre=abc"],
    ["a parameter that does not exist (never silently ignored)", "?ratingMin=5"],
  ])("rejects %s with 400", async (_name, query) => {
    const me = await registerAgent();

    const res = await asUser(me).get(`/media${query}`);

    expect(res.status).toBe(400);
    expect(errorCode(res.body)).toBe("VALIDATION_ERROR");
  });
});
