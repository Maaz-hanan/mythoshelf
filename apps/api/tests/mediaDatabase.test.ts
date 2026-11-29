import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../src/database/prisma";
import { ensureGenres, registerAgent, resetUsers } from "./helpers";

// These tests talk to the database directly. They prove the rules written as raw SQL in the `media` migration
// (CHECK constraints and case-insensitive unique indexes) exist, even if the API layer were bypassed.

beforeAll(ensureGenres);
beforeEach(resetUsers);
afterAll(async () => {
  await resetUsers();
  await prisma.$disconnect();
});

describe("Media CHECK constraints", () => {
  it("accept ratings 0..10 and refuse 11", async () => {
    const { user } = await registerAgent();
    const base = { userId: user.id, title: "t", mediaType: "MOVIE" } as const;

    await expect(
      prisma.media.create({ data: { ...base, personalRating: 0 } }),
    ).resolves.toBeDefined();
    await expect(
      prisma.media.create({ data: { ...base, personalRating: 10 } }),
    ).resolves.toBeDefined();
    await expect(prisma.media.create({ data: { ...base, personalRating: 11 } })).rejects.toThrow();
    await expect(prisma.media.create({ data: { ...base, personalRating: -1 } })).rejects.toThrow();
  });

  it("refuse release years outside 1888..2100", async () => {
    const { user } = await registerAgent();
    const base = { userId: user.id, title: "t", mediaType: "MOVIE" } as const;

    await expect(
      prisma.media.create({ data: { ...base, releaseYear: 1888 } }),
    ).resolves.toBeDefined();
    await expect(prisma.media.create({ data: { ...base, releaseYear: 1887 } })).rejects.toThrow();
    await expect(prisma.media.create({ data: { ...base, releaseYear: 2101 } })).rejects.toThrow();
  });

  it("refuse a custom type label on anything but Other", async () => {
    const { user } = await registerAgent();

    await expect(
      prisma.media.create({
        data: { userId: user.id, title: "t", mediaType: "OTHER", customTypeLabel: "Game" },
      }),
    ).resolves.toBeDefined();
    await expect(
      prisma.media.create({
        data: { userId: user.id, title: "t", mediaType: "MOVIE", customTypeLabel: "Game" },
      }),
    ).rejects.toThrow();
  });
});

describe("case-insensitive unique indexes", () => {
  it("stop a second predefined genre that differs only in case", async () => {
    await expect(prisma.genre.create({ data: { name: "action" } })).rejects.toThrow(); // "Action" exists
  });

  it("stop one user from owning two genres that differ only in case, but not two different users", async () => {
    const a = await registerAgent();
    const b = await registerAgent();

    await prisma.genre.create({ data: { name: "Cozy", ownerId: a.user.id } });

    await expect(
      prisma.genre.create({ data: { name: "COZY", ownerId: a.user.id } }),
    ).rejects.toThrow();
    await expect(
      prisma.genre.create({ data: { name: "cozy", ownerId: b.user.id } }),
    ).resolves.toBeDefined();
  });

  it("stop one user from owning two tags that differ only in case", async () => {
    const a = await registerAgent();
    const b = await registerAgent();

    await prisma.tag.create({ data: { name: "Rewatch", userId: a.user.id } });

    await expect(
      prisma.tag.create({ data: { name: "rewatch", userId: a.user.id } }),
    ).rejects.toThrow();
    await expect(
      prisma.tag.create({ data: { name: "rewatch", userId: b.user.id } }),
    ).resolves.toBeDefined();
  });
});

describe("deleting things that titles link to", () => {
  it("removing a genre unlinks it from titles but keeps the titles", async () => {
    const a = await registerAgent();
    const genre = await prisma.genre.create({ data: { name: "Cozy", ownerId: a.user.id } });
    const media = await prisma.media.create({
      data: { userId: a.user.id, title: "t", mediaType: "MOVIE" },
    });
    await prisma.mediaGenre.create({ data: { mediaId: media.id, genreId: genre.id } });

    await prisma.genre.delete({ where: { id: genre.id } });

    expect(await prisma.media.count({ where: { id: media.id } })).toBe(1);
    expect(await prisma.mediaGenre.count({ where: { mediaId: media.id } })).toBe(0);
  });

  it("deleting a user removes their titles, links and custom genres together", async () => {
    const a = await registerAgent();
    const genre = await prisma.genre.create({ data: { name: "Cozy", ownerId: a.user.id } });
    const media = await prisma.media.create({
      data: { userId: a.user.id, title: "t", mediaType: "MOVIE" },
    });
    await prisma.mediaGenre.create({ data: { mediaId: media.id, genreId: genre.id } });

    await prisma.user.delete({ where: { id: a.user.id } });

    expect(await prisma.media.count()).toBe(0);
    expect(await prisma.mediaGenre.count()).toBe(0);
    expect(await prisma.genre.count({ where: { id: genre.id } })).toBe(0);
  });
});
