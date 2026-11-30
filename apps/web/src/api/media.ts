import {
  mediaListResponseSchema,
  mediaResponseSchema,
  type CreateMediaInput,
  type UpdateMediaInput,
} from "@mythoshelf/contracts";
import { apiRequest, noContentSchema } from "./client";

/** What the Library page asks for. Empty strings mean "no filter". It is also the cache key of the list. */
export type LibraryQuery = {
  q: string;
  type: string;
  status: string;
  genre: string;
  tag: string;
  sort: string;
  page: number;
};

export function listMedia(query: LibraryQuery) {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.type) params.set("type", query.type);
  if (query.status) params.set("status", query.status);
  if (query.genre) params.set("genre", query.genre);
  if (query.tag) params.set("tag", query.tag);
  params.set("sort", query.sort);
  params.set("page", String(query.page));
  return apiRequest(`/media?${params.toString()}`, mediaListResponseSchema);
}

export async function getMedia(id: string) {
  const response = await apiRequest(`/media/${id}`, mediaResponseSchema);
  return response.data.media;
}

export async function createMedia(input: CreateMediaInput) {
  const response = await apiRequest("/media", mediaResponseSchema, { method: "POST", body: input });
  return response.data.media;
}

export async function updateMedia(id: string, input: UpdateMediaInput) {
  const response = await apiRequest(`/media/${id}`, mediaResponseSchema, {
    method: "PATCH",
    body: input,
  });
  return response.data.media;
}

export function deleteMedia(id: string) {
  return apiRequest(`/media/${id}`, noContentSchema, { method: "DELETE" });
}
