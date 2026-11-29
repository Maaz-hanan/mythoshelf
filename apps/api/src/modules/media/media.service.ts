import type {
  CreateMediaInput,
  MediaListQuery,
  MediaSort,
  UpdateMediaInput,
} from "@mythoshelf/contracts";
import { prisma } from "../../database/prisma";
import { notFound, validationError } from "../../utils/httpErrors";
import { escapeLikePattern } from "../../utils/search";
import { resolveGenreIds } from "../genres/genres.service";
import { resolveTagIds } from "../tags/tags.service";
import { toMediaCard, toMediaDetail } from "./media.serializers";

const GENRE_LINKS = { include: { genre: { select: { id: true, name: true } } } } as const;
const TAG_LINKS = { include: { tag: { select: { id: true, name: true } } } } as const;

/** Empty text means "nothing": stored as NULL so "no notes" has exactly one representation. */
const blankToNull = (value: string | null | undefined) =>
  value === undefined ? undefined : value === "" ? null : value;

function orderByFor(sort: MediaSort) {
  // Every sort ends with id: equal values still have one fixed order, so pages never overlap or skip.
  switch (sort) {
    case "recentlyUpdated":
      return [{ updatedAt: "desc" as const }, { id: "asc" as const }];
    case "titleAsc":
      return [{ title: "asc" as const }, { id: "asc" as const }];
    case "ratingDesc":
      return [
        { personalRating: { sort: "desc" as const, nulls: "last" as const } },
        { id: "asc" as const },
      ];
    case "ratingAsc":
      return [
        { personalRating: { sort: "asc" as const, nulls: "last" as const } },
        { id: "asc" as const },
      ];
    case "recentlyAdded":
      return [{ createdAt: "desc" as const }, { id: "asc" as const }];
  }
}

/** The caller's library, one page. `userId` always comes from the session and is the first condition. */
export async function listMedia(userId: string, query: MediaListQuery) {
  const insensitive = "insensitive" as const;
  const text = query.q ? escapeLikePattern(query.q) : undefined; // see utils/search.ts: % and _ are LIKE wildcards
  const where = {
    userId,
    ...(text
      ? {
          OR: [
            { title: { contains: text, mode: insensitive } },
            { genres: { some: { genre: { name: { contains: text, mode: insensitive } } } } },
            { tags: { some: { tag: { name: { contains: text, mode: insensitive } } } } },
          ],
        }
      : {}),
    ...(query.type?.length ? { mediaType: { in: query.type } } : {}),
    ...(query.status?.length ? { status: { in: query.status } } : {}),
    ...(query.genre?.length ? { genres: { some: { genreId: { in: query.genre } } } } : {}),
    ...(query.tag?.length ? { tags: { some: { tagId: { in: query.tag } } } } : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.media.findMany({
      where,
      orderBy: orderByFor(query.sort),
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
      include: { genres: GENRE_LINKS },
    }),
    prisma.media.count({ where }),
  ]);

  return {
    data: rows.map(toMediaCard),
    meta: {
      page: query.page,
      pageSize: query.pageSize,
      total,
      totalPages: Math.ceil(total / query.pageSize),
    },
  };
}

/** 404 (never 403) for titles that are missing OR belong to someone else: callers cannot tell the difference. */
export async function getMedia(userId: string, id: string) {
  const row = await prisma.media.findFirst({
    where: { id, userId },
    include: { genres: GENRE_LINKS, tags: TAG_LINKS },
  });
  if (!row) throw notFound("Title not found.");
  return toMediaDetail(row);
}

export async function createMedia(userId: string, input: CreateMediaInput) {
  const genreIds = await resolveGenreIds(userId, input.genreIds);
  const tagIds = await resolveTagIds(userId, input.tagNames);

  const row = await prisma.media.create({
    data: {
      userId, // from the verified session, never from the request body
      title: input.title,
      mediaType: input.mediaType,
      customTypeLabel: input.mediaType === "OTHER" ? (input.customTypeLabel ?? null) : null,
      description: blankToNull(input.description) ?? null,
      releaseYear: input.releaseYear ?? null,
      personalRating: input.personalRating ?? null,
      status: input.status ?? "PLANNED",
      sourceUrl: input.sourceUrl ?? null,
      personalNotes: blankToNull(input.personalNotes) ?? null,
      genres: { create: genreIds.map((genreId) => ({ genreId })) },
      tags: { create: tagIds.map((tagId) => ({ tagId })) },
    },
    include: { genres: GENRE_LINKS, tags: TAG_LINKS },
  });
  return toMediaDetail(row);
}

/** PATCH: only the fields that were sent change. genreIds / tagNames, when sent, REPLACE the whole set. */
export async function updateMedia(userId: string, id: string, input: UpdateMediaInput) {
  const current = await prisma.media.findFirst({
    where: { id, userId },
    select: { mediaType: true },
  });
  if (!current) throw notFound("Title not found.");

  const finalType = input.mediaType ?? current.mediaType;
  if (finalType !== "OTHER" && input.customTypeLabel != null) {
    throw validationError("Request validation failed.", [
      { path: "customTypeLabel", message: "A custom type name only applies to the Other type." },
    ]);
  }

  const genreIds =
    input.genreIds === undefined ? undefined : await resolveGenreIds(userId, input.genreIds);
  const tagIds =
    input.tagNames === undefined ? undefined : await resolveTagIds(userId, input.tagNames);

  const row = await prisma.media.update({
    where: { id, userId }, // both: even right after the check above, the write is still scoped to the owner
    data: {
      updatedAt: new Date(), // bump even when only genres or tags changed
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.mediaType !== undefined ? { mediaType: input.mediaType } : {}),
      // Leaving OTHER removes the custom label; staying on OTHER keeps it unless a new one was sent.
      ...(finalType !== "OTHER"
        ? { customTypeLabel: null }
        : input.customTypeLabel !== undefined
          ? { customTypeLabel: input.customTypeLabel }
          : {}),
      ...(input.description !== undefined ? { description: blankToNull(input.description) } : {}),
      ...(input.releaseYear !== undefined ? { releaseYear: input.releaseYear } : {}),
      ...(input.personalRating !== undefined ? { personalRating: input.personalRating } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.sourceUrl !== undefined ? { sourceUrl: input.sourceUrl } : {}),
      ...(input.personalNotes !== undefined
        ? { personalNotes: blankToNull(input.personalNotes) }
        : {}),
      // deleteMany + create inside one nested write = replaced atomically
      ...(genreIds
        ? { genres: { deleteMany: {}, create: genreIds.map((genreId) => ({ genreId })) } }
        : {}),
      ...(tagIds ? { tags: { deleteMany: {}, create: tagIds.map((tagId) => ({ tagId })) } } : {}),
    },
    include: { genres: GENRE_LINKS, tags: TAG_LINKS },
  });
  return toMediaDetail(row);
}

export async function deleteMedia(userId: string, id: string) {
  const result = await prisma.media.deleteMany({ where: { id, userId } });
  if (result.count === 0) throw notFound("Title not found.");
}
