import type { TagWithCount } from "@mythoshelf/contracts";
import { prisma } from "../../database/prisma";
import { cleanName } from "../../utils/ids";
import { isUniqueViolation } from "../../utils/prismaErrors";

/** The caller's own tags with the number of titles using each (0 = unused). */
export async function listTags(userId: string): Promise<TagWithCount[]> {
  const rows = await prisma.tag.findMany({
    where: { userId },
    orderBy: { name: "asc" },
    select: { id: true, name: true, _count: { select: { media: true } } },
  });
  return rows.map((row) => ({ id: row.id, name: row.name, usageCount: row._count.media }));
}

/**
 * Turns tag names into the caller's tag ids, creating the ones that do not exist yet.
 * Names match ignoring case ("Rewatch" and "rewatch" are one tag; the first spelling is kept).
 * Runs BEFORE the media write and not inside its transaction: a duplicate-key error inside a PostgreSQL
 * transaction would poison the whole transaction, so the race is handled here by simply looking again.
 */
export async function resolveTagIds(
  userId: string,
  names: string[] | undefined,
): Promise<string[]> {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const raw of names ?? []) {
    const name = cleanName(raw);
    if (name.length === 0 || seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    cleaned.push(name);
  }

  const ids: string[] = [];
  for (const name of cleaned) {
    const find = () =>
      prisma.tag.findFirst({
        where: { userId, name: { equals: name, mode: "insensitive" } },
        select: { id: true },
      });
    const existing = await find();
    if (existing) {
      ids.push(existing.id);
      continue;
    }
    try {
      const created = await prisma.tag.create({ data: { userId, name }, select: { id: true } });
      ids.push(created.id);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const winner = await find(); // another request created it a moment ago
      if (!winner) throw error;
      ids.push(winner.id);
    }
  }
  return ids;
}
