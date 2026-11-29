import { Router } from "express";
import { loadSession } from "../middleware/auth";
import { originCheck } from "../middleware/originCheck";
import { authRouter } from "../modules/auth/auth.routes";
import { genresRouter } from "../modules/genres/genres.routes";
import { healthRouter } from "../modules/health/health.routes";
import { mediaRouter } from "../modules/media/media.routes";
import { tagsRouter } from "../modules/tags/tags.routes";
import { usersRouter } from "../modules/users/users.routes";

/** Mounted at /api/v1. Each stage adds its module routers here. */
export const apiRouter = Router();

apiRouter.use(originCheck); // CSRF layer 1: state-changing requests need an allowed Origin
apiRouter.use(loadSession); // sets req.auth when the cookie maps to a live session

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/users", usersRouter);
apiRouter.use("/genres", genresRouter);
apiRouter.use("/tags", tagsRouter);
apiRouter.use("/media", mediaRouter);
