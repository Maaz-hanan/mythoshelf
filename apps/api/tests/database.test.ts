import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "../src/database/prisma";
import { PREDEFINED_GENRES, seedGenres } from "../src/database/seedGenres";

beforeAll(async () => {
  await prisma.genre.deleteMany({ where: { ownerId: null } });
});

afterAll(async () => {
  await prisma.$disconnect();
});

describe("database and seed", () => {
  it("seeds predefined genres", async () => {
    const result = await seedGenres(prisma);

    expect(result.created).toBe(PREDEFINED_GENRES.length);
    expect(await prisma.genre.count({ where: { ownerId: null } })).toBe(PREDEFINED_GENRES.length);
  });

  it("is idempotent: running the seed again creates nothing new", async () => {
    const result = await seedGenres(prisma);

    expect(result.created).toBe(0);
    expect(result.existing).toBe(PREDEFINED_GENRES.length);
    expect(await prisma.genre.count({ where: { ownerId: null } })).toBe(PREDEFINED_GENRES.length);
  });
});
