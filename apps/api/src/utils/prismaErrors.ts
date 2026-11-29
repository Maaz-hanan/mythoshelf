/** True when PostgreSQL refused a duplicate (Prisma error code P2002). Checked structurally, like in users.service. */
export function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "P2002";
}
