import { Router } from "express";
import { csrfProtect, requireAuth } from "../../middleware/auth";
import { currentUserId } from "../../utils/currentUser";
import { listTags } from "./tags.service";

export const tagsRouter = Router();

tagsRouter.use(requireAuth, csrfProtect);
tagsRouter.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// GET /tags: the caller's own tags with usage counts. Tags are created through POST/PATCH /media (tagNames).
tagsRouter.get("/", async (req, res) => {
  res.json({ data: { tags: await listTags(currentUserId(req)) } });
});
