import type { FastifyInstance } from "fastify";
import { prisma } from "@twiggy/database";
import { env } from "../env.js";

export async function healthRoutes(app: FastifyInstance): Promise<void> {
  app.get("/health", async () => {
    return {
      status: "ok",
      service: "twiggy-genie-api",
      timestamp: new Date().toISOString(),
      aiProvider: env.AI_PROVIDER,
      hasGeminiKey: Boolean(env.GEMINI_API_KEY),
      hasOpenAiKey: Boolean(env.OPENAI_API_KEY),
    };
  });

  app.get("/ready", async (_request, reply) => {
    try {
      const [restaurants, dishes] = await Promise.all([
        prisma.restaurant.count(),
        prisma.dish.count(),
      ]);
      return {
        status: "ready",
        database: "connected",
        restaurants,
        dishes,
      };
    } catch (err) {
      return reply.status(503).send({
        status: "not_ready",
        database: "disconnected",
        error: err instanceof Error ? err.message : "Database unavailable",
      });
    }
  });
}
