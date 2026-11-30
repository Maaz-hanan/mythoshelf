import { genreResponseSchema, genresResponseSchema } from "@mythoshelf/contracts";
import { apiRequest } from "./client";

export async function listGenres() {
  const response = await apiRequest("/genres", genresResponseSchema);
  return response.data.genres;
}

export async function createGenre(name: string) {
  const response = await apiRequest("/genres", genreResponseSchema, {
    method: "POST",
    body: { name },
  });
  return response.data.genre;
}
