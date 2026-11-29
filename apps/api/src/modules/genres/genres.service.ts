import type { CreateGenreInput, Genre } from "@mythoshelf/contracts";
import { prisma } from "../../database/prisma";
import { AppError, validationError } from "../../utils/httpErrors";
import { cleanName } from "../../utils/ids";
import { isUniqueViolation } from "../../utils/prismaErrors";

const toGenre = (row: { id: string; name: string; ownerId: string | null }): Genre => ({
  id: row.id,
  name: row.name,
  isCustom: row.ownerId !== null,
});

/** The predefined genres plus the caller's own. Other users' custom genres are never visible. */
export async function listGenres(userId: string): Promise<Genre[]> {
  const rows = await prisma.genre.findMany({
    where: { OR: [{ ownerId: null }, { ownerId: userId }] },
    orderBy: { name: "asc" },
    select: { id: true, name: true, ownerId: true },
  });
  return rows.map(toGenre);
}

const alreadyExists = () =>
  new AppError(409, "CONFLICT", "That genre already exists.", [
    { path: "name", message: "That genre already exists." },
  ]);

/** Creates a custom genre for the caller. A name equal (ignoring case) to a predefined or own genre is refused. */
export async function createGenre(userId: string, input: CreateGenreInput): Promise<Genre> {
  const name = cleanName(input.name);
  if (name.length === 0) throw validationError("Enter a genre name.");

  const existing = await prisma.genre.findFirst({
    where: {
      name: { equals: name, mode: "insensitive" },
      OR: [{ ownerId: null }, { ownerId: userId }],
    },
    select: { id: true },
  });
  if (existing) throw alreadyExists();

  try {
    const row = await prisma.genre.create({
      data: { name, ownerId: userId },
      select: { id: true, name: true, ownerId: true },
    });
    return toGenre(row);
  } catch (error) {
    if (isUniqueViolation(error)) throw alreadyExists(); // two requests racing: the partial unique index decides
    throw error;
  }
}

/**
 * Checks that every id is a predefined genre or one of the caller's own. Returns the de-duplicated ids.
 * A genre owned by someone else is reported exactly like an unknown id.
 */
export async function resolveGenreIds(
  userId: string,
  ids: string[] | undefined,
): Promise<string[]> {
  const unique = [...new Set(ids ?? [])];
  if (unique.length === 0) return [];
  const found = await prisma.genre.count({
    where: { id: { in: unique }, OR: [{ ownerId: null }, { ownerId: userId }] },
  });
  if (found !== unique.length) {
    throw validationError("Request validation failed.", [
      { path: "genreIds", message: "One or more genres do not exist." },
    ]);
  }
  return unique;
}
