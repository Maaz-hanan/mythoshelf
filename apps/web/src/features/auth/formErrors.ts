import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { ApiError } from "../../api/client";

/**
 * Shows an API failure on the form: errors the server tied to a field go under that field,
 * everything else (wrong password, rate limit, network) goes into one message at the top (`errors.root.server`).
 */
export function applyApiError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[],
) {
  if (!(error instanceof ApiError)) {
    setError("root.server", { message: "Something went wrong. Please try again." });
    return;
  }
  let placed = false;
  for (const detail of error.details ?? []) {
    const field = fields.find((name) => name === detail.path);
    if (field) {
      setError(field, { type: "server", message: detail.message });
      placed = true;
    }
  }
  if (!placed) setError("root.server", { message: error.message });
}

/** Only follow in-app paths (guards against being sent to another site). */
export function safeRedirectTarget(from: unknown): string {
  return typeof from === "string" && from.startsWith("/") && !from.startsWith("//") ? from : "/";
}
