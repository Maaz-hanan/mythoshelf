import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  WEB_ORIGIN: z.string().min(1).default("http://localhost:5173"),
  DATABASE_URL: z.string().min(1),
  /** Absolute session lifetime (decision 2026-11-28: 30 days, not extended on use). */
  SESSION_TTL_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  /** Outgoing mail. In development this is Mailpit from docker-compose (fake inbox on http://localhost:8025). */
  SMTP_HOST: z.string().min(1).default("localhost"),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(1025),
  MAIL_FROM: z.string().min(3).default("MythoShelf <no-reply@mythoshelf.local>"),
  /** Base URL used in email links. Defaults to the first WEB_ORIGIN. */
  APP_BASE_URL: z.url().optional(),
});

/** Parses and validates environment variables. Throws a readable error if anything is wrong. */
export function parseEnv(source: NodeJS.ProcessEnv) {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const lines = result.error.issues.map((i) => `  - ${i.path.map(String).join(".")}: ${i.message}`);
    throw new Error(
      `Invalid environment configuration:\n${lines.join("\n")}\n` +
        "Check apps/api/.env (compare with apps/api/.env.example).",
    );
  }
  const parsed = result.data;
  const webOrigins = parsed.WEB_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  return {
    ...parsed,
    webOrigins,
    appBaseUrl: (parsed.APP_BASE_URL ?? webOrigins[0] ?? "http://localhost:5173").replace(/\/+$/, ""),
  };
}

export const env = parseEnv(process.env);
export type Env = typeof env;
