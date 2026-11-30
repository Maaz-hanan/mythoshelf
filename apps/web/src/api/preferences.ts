import { preferencesResponseSchema, type UpdatePreferencesInput } from "@mythoshelf/contracts";
import { apiRequest } from "./client";

export async function updatePreferences(input: UpdatePreferencesInput) {
  const response = await apiRequest("/users/me/preferences", preferencesResponseSchema, {
    method: "PATCH",
    body: input,
  });
  return response.data;
}
