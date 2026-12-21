import type { FastifyInstance } from "fastify";
import {
  EvalTokenRequestSchema,
  LoginSchema,
  SignupSchema,
  UpdateProfileSchema,
} from "@twiggy/shared";
import { clearAuthCookie, requireAuth, setAuthCookie } from "../auth.js";
import { toUserProfileDTO } from "../services/mappers.js";
import {
  createEvalUserToken,
  loginUser,
  signupUser,
  updateUserProfile,
} from "../services/auth.service.js";

export async function authRoutes(app: FastifyInstance): Promise<void> {
  app.post("/api/auth/signup", async (request, reply) => {
    const body = SignupSchema.parse(request.body);
    const { user, token } = await signupUser(body);
    setAuthCookie(reply, token);
    return reply.status(201).send({ user });
  });

  app.post("/api/auth/login", async (request, reply) => {
    const body = LoginSchema.parse(request.body);
    const { user, token } = await loginUser(body);
    setAuthCookie(reply, token);
    return reply.send({ user });
  });

  app.post("/api/auth/logout", async (_request, reply) => {
    clearAuthCookie(reply);
    return reply.send({ ok: true });
  });

  app.get("/api/profile", async (request) => {
    const user = await requireAuth(request);
    return { user: toUserProfileDTO(user) };
  });

  app.patch("/api/profile", async (request) => {
    const user = await requireAuth(request);
    const body = UpdateProfileSchema.parse(request.body);
    const updated = await updateUserProfile(user.id, body);
    return { user: updated };
  });

  /**
   * Mandatory competition evaluation endpoint: POST /api/eval/token
   * Creates a fresh evaluation user with supplied preferences and returns { token }.
   */
  app.post("/api/eval/token", async (request, reply) => {
    const body = EvalTokenRequestSchema.parse(request.body);
    const { token } = await createEvalUserToken(body);
    return reply.status(201).send({ token });
  });
}
