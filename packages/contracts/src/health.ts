import { z } from "zod";

export const healthDataSchema = z.object({
  status: z.enum(["ok", "error"]),
  db: z.enum(["up", "down"]),
});
export type HealthData = z.infer<typeof healthDataSchema>;

export const healthResponseSchema = z.object({ data: healthDataSchema });
export type HealthResponse = z.infer<typeof healthResponseSchema>;
