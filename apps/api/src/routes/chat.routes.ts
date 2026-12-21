import type { FastifyInstance } from "fastify";
import { prisma } from "@twiggy/database";
import { ChatRequestSchema } from "@twiggy/shared";
import { requireAuth } from "../auth.js";
import { runGenieAgent } from "../agent/genie-agent.js";

export async function chatRoutes(app: FastifyInstance): Promise<void> {
  app.post("/api/chat", async (request) => {
    const user = await requireAuth(request);
    const body = ChatRequestSchema.parse(request.body);
    return runGenieAgent({
      user,
      message: body.message,
      sessionId: body.sessionId,
      pendingConfirmationId: body.pendingConfirmationId,
      explicitHighValueConsent: body.explicitHighValueConsent,
    });
  });

  app.get("/api/chat/sessions", async (request) => {
    const user = await requireAuth(request);
    const sessions = await prisma.chatSession.findMany({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
      take: 20,
      select: {
        id: true,
        title: true,
        pendingConfirmationId: true,
        updatedAt: true,
        createdAt: true,
      },
    });
    return { sessions };
  });

  app.get("/api/chat/sessions/:id", async (request, reply) => {
    const user = await requireAuth(request);
    const { id } = request.params as { id: string };
    if (!/^[a-f0-9]{24}$/i.test(id)) {
      return reply.status(404).send({
        error: { code: "SESSION_NOT_FOUND", message: "Chat session not found" },
      });
    }
    const session = await prisma.chatSession.findFirst({
      where: { id, userId: user.id },
    });
    if (!session) {
      return reply.status(404).send({
        error: { code: "SESSION_NOT_FOUND", message: "Chat session not found" },
      });
    }
    return { session };
  });
}
