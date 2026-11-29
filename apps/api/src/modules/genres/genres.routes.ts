import { createGenreSchema, type CreateGenreInput } from "@mythoshelf/contracts";
import { Router } from "express";
import { csrfProtect, requireAuth } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { currentUserId } from "../../utils/currentUser";
import { createGenre, listGenres } from "./genres.service";

export const genresRouter = Router();

genresRouter.use(requireAuth, csrfProtect);
genresRouter.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// GET /genres: predefined + the caller's own
genresRouter.get("/", async (req, res) => {
  res.json({ data: { genres: await listGenres(currentUserId(req)) } });
});

// POST /genres  { name }
genresRouter.post("/", validateBody(createGenreSchema), async (req, res) => {
  const genre = await createGenre(currentUserId(req), req.body as CreateGenreInput);
  res.status(201).json({ data: { genre } });
});
