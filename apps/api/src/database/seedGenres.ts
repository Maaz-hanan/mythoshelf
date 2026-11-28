import type { PrismaClient } from "../generated/prisma/client";

export const PREDEFINED_GENRES = [
  "Action",
  "Adventure",
  "Animation",
  "Comedy",
  "Crime",
  "Documentary",
  "Drama",
  "Fantasy",
  "Historical",
  "Horror",
  "Mystery",
  "Psychological",
  "Romance",
  "Sci-Fi",
  "Slice of Life",
  "Sports",
  "Supernatural",
  "Thriller",
] as const;

/**
 * Inserts predefined (global, ownerId = NULL) genres. Safe to run repeatedly:
 * a genre that already exists (case-insensitive) is left alone.
 */
export async function seedGenres(db: PrismaClient) {
  let created = 0;
  let existing = 0;

  for (const name of PREDEFINED_GENRES) {
    const found = await db.genre.findFirst({
      where: { ownerId: null, name: { equals: name, mode: "insensitive" } },
      select: { id: true },
    });
    if (found) {
      existing += 1;
    } else {
      await db.genre.create({ data: { name } });
      created += 1;
    }
  }

  return { created, existing };
}
