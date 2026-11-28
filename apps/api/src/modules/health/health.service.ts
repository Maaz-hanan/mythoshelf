import { prisma } from "../../database/prisma";

/** True when the database answers a trivial query. Never throws. */
export async function isDatabaseUp(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}
