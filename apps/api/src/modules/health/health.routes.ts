import { Router } from "express";
import type { HealthResponse } from "@mythoshelf/contracts";
import { isDatabaseUp } from "./health.service";

export const healthRouter = Router();

// GET /api/v1/health  (public; exposes no versions, hostnames or secrets)
healthRouter.get("/", async (_req, res) => {
  const dbUp = await isDatabaseUp();
  const body: HealthResponse = {
    data: { status: dbUp ? "ok" : "error", db: dbUp ? "up" : "down" },
  };
  res.status(dbUp ? 200 : 503).json(body);
});
