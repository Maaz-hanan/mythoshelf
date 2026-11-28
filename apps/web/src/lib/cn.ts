/** Joins class names, skipping falsy values: cn("a", isOn && "b") -> "a b" or "a". */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}
