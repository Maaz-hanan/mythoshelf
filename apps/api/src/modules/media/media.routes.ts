import {
  createMediaSchema,
  mediaListQuerySchema,
  updateMediaSchema,
  type CreateMediaInput,
  type UpdateMediaInput,
} from "@mythoshelf/contracts";
import { Router } from "express";
import { csrfProtect, requireAuth } from "../../middleware/auth";
import { validateBody } from "../../middleware/validate";
import { currentUserId } from "../../utils/currentUser";
import { idParam } from "../../utils/ids";
import { createMedia, deleteMedia, getMedia, listMedia, updateMedia } from "./media.service";

export const mediaRouter = Router();

mediaRouter.use(requireAuth, csrfProtect);
mediaRouter.use((_req, res, next) => {
  res.set("Cache-Control", "no-store"); // private data: never kept by shared caches
  next();
});

// GET /media?q=&type=&status=&genre=&tag=&sort=&page=&pageSize=
mediaRouter.get("/", async (req, res) => {
  // Express 5: req.query is read-only, so it is parsed here instead of by a middleware that replaces it.
  const query = mediaListQuerySchema.parse(req.query);
  res.json(await listMedia(currentUserId(req), query));
});

// POST /media
mediaRouter.post("/", validateBody(createMediaSchema), async (req, res) => {
  const media = await createMedia(currentUserId(req), req.body as CreateMediaInput);
  res.status(201).json({ data: { media } });
});

// GET /media/:id
mediaRouter.get("/:id", async (req, res) => {
  res.json({ data: { media: await getMedia(currentUserId(req), idParam(req.params.id)) } });
});

// PATCH /media/:id
mediaRouter.patch("/:id", validateBody(updateMediaSchema), async (req, res) => {
  const media = await updateMedia(
    currentUserId(req),
    idParam(req.params.id),
    req.body as UpdateMediaInput,
  );
  res.json({ data: { media } });
});

// DELETE /media/:id
mediaRouter.delete("/:id", async (req, res) => {
  await deleteMedia(currentUserId(req), idParam(req.params.id));
  res.status(204).end();
});
