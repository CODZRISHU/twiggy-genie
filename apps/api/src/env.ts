import "dotenv/config";
import { z } from "zod";
import {
  DEFAULT_AVG_TRAVEL_SPEED_KMH,
  DEFAULT_CONFIRMATION_TTL_MINUTES,
  DEFAULT_HIGH_VALUE_THRESHOLD_INR,
} from "@twiggy/shared";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.string().min(1).default("mongodb://127.0.0.1:27017/twiggy_genie"),
  JWT_SECRET: z
    .string()
    .min(16)
    .default("dev-only-twiggy-genie-jwt-secret-change-in-production-32b"),
  JWT_ISSUER: z.string().default("twiggy-genie-api"),
  JWT_AUDIENCE: z.string().default("twiggy-genie-clients"),
  JWT_EXPIRES_IN: z.string().default("7d"),
  COOKIE_SECRET: z
    .string()
    .min(16)
    .default("dev-only-twiggy-genie-cookie-secret-change-in-prod"),
  COOKIE_SECURE: z
    .string()
    .optional()
    .transform((v) => v === "true"),
  COOKIE_SAME_SITE: z.enum(["lax", "strict", "none"]).default("lax"),
  API_PORT: z.coerce
    .number()
    .int()
    .positive()
    .default(Number(process.env.PORT) || 3001),
  API_HOST: z.string().default("0.0.0.0"),
  CORS_ORIGINS: z.string().default("http://localhost:5173,http://127.0.0.1:5173"),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(180),
  RATE_LIMIT_WINDOW: z.string().default("1 minute"),
  AVG_TRAVEL_SPEED_KMH: z.coerce.number().positive().default(DEFAULT_AVG_TRAVEL_SPEED_KMH),
  CONFIRMATION_TTL_MINUTES: z.coerce.number().positive().default(DEFAULT_CONFIRMATION_TTL_MINUTES),
  HIGH_VALUE_THRESHOLD_INR: z.coerce.number().positive().default(DEFAULT_HIGH_VALUE_THRESHOLD_INR),
  ENABLE_ORDER_SIMULATOR: z
    .string()
    .optional()
    .transform((v) => v !== "false"),
  ORDER_SIMULATOR_TICK_MS: z.coerce.number().int().positive().default(15000),
  AI_PROVIDER: z.enum(["auto", "gemini", "openai", "deterministic"]).default("auto"),
  GEMINI_API_KEY: z.string().optional().default(""),
  GEMINI_MODEL: z.string().optional().default("gemini-2.5-flash"),
  OPENAI_API_KEY: z.string().optional().default(""),
  OPENAI_BASE_URL: z.string().optional().default(""),
  OPENAI_MODEL: z.string().optional().default("gpt-4o-mini"),
});

export type AppEnv = z.infer<typeof EnvSchema>;
export const env: AppEnv = EnvSchema.parse(process.env);
export const AUTH_COOKIE_NAME = "twiggy_token";
