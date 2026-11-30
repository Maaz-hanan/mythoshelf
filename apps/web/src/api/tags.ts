import { tagsResponseSchema } from "@mythoshelf/contracts";
import { apiRequest } from "./client";

export async function listTags() {
  const response = await apiRequest("/tags", tagsResponseSchema);
  return response.data.tags;
}
