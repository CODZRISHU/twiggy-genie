import "dotenv/config";
import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  MCP_PORT: z.coerce
    .number()
    .int()
    .positive()
    .default(Number(process.env.PORT) || 3002),
  MCP_HOST: z.string().default("0.0.0.0"),
  API_BASE_URL: z.string().url().default("http://localhost:3001"),
  JWT_SECRET: z
    .string()
    .min(16)
    .default("dev-only-twiggy-genie-jwt-secret-change-in-production-32b"),
  JWT_ISSUER: z.string().default("twiggy-genie-api"),
  JWT_AUDIENCE: z.string().default("twiggy-genie-clients"),
  CORS_ORIGINS: z.string().default("*"),
});

export const env = EnvSchema.parse(process.env);
