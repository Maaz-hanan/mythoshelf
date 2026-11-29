import { notFound } from "./httpErrors";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Reads a :id route parameter. Anything that is not a UUID is answered with 404 (not 400, and never a database
 * error): "there is nothing at this address" is the same answer for a malformed and for an unknown id.
 */
export function idParam(value: unknown): string {
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) throw notFound("Title not found.");
  return value;
}

/** Trim and collapse inner whitespace: "  Slice   of  Life " -> "Slice of Life". */
export function cleanName(name: string): string {
  return name.trim().replace(/\s+/g, " ");
}
