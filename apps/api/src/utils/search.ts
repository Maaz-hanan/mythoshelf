/**
 * Makes user text safe to put inside a LIKE / ILIKE pattern.
 * In SQL LIKE, `%` means "any characters", `_` means "any one character" and `\` is the escape character.
 * Prisma's `contains` does NOT escape them (verified by the owner's test run: searching "%" matched every title),
 * so "100%" would match everything and a lone "\" would make PostgreSQL fail. Each of the three characters gets a
 * backslash in front, which makes it an ordinary character again.
 */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}
