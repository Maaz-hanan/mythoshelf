import { Router } from "express";
import { healthRouter } from "../modules/health/health.routes";

/** Mounted at /api/v1. Each stage adds its module routers here. */
export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
