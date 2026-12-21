import crypto from "node:crypto";
import { prisma, type User } from "@twiggy/database";
import {
  normalizeAllergens,
  type Diet,
  type EvalTokenRequestSchema,
  type LoginSchema,
  type SignupSchema,
  type UpdateProfileSchema,
} from "@twiggy/shared";
import type { z } from "zod";
import { hashPassword, signAuthToken, verifyPassword } from "../auth.js";
import { Errors } from "../errors.js";
import { toUserProfileDTO } from "./mappers.js";

export async function signupUser(input: z.infer<typeof SignupSchema>) {
  const email = input.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw Errors.conflict("EMAIL_EXISTS", "An account with this email already exists.");
  }

  const passwordHash = await hashPassword(input.password);
  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      name: input.name,
      city: input.city,
      deliveryAddress: input.deliveryAddress?.trim() || `${input.city} City Center`,
      diet: input.diet,
      allergens: normalizeAllergens(input.allergens),
      budget: input.budget,
      isEvalUser: false,
    },
  });

  const token = signAuthToken(user);
  return { user: toUserProfileDTO(user), token };
}

export async function loginUser(input: z.infer<typeof LoginSchema>) {
  const email = input.email.toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw Errors.unauthorized("Invalid email or password", "INVALID_CREDENTIALS");
  }
  const ok = await verifyPassword(input.password, user.passwordHash);
  if (!ok) {
    throw Errors.unauthorized("Invalid email or password", "INVALID_CREDENTIALS");
  }
  const token = signAuthToken(user);
  return { user: toUserProfileDTO(user), token };
}

export async function updateUserProfile(
  userId: string,
  input: z.infer<typeof UpdateProfileSchema>
) {
  const data: Record<string, unknown> = {};
  if (input.name !== undefined) data.name = input.name;
  if (input.city !== undefined) data.city = input.city;
  if (input.deliveryAddress !== undefined) data.deliveryAddress = input.deliveryAddress;
  if (input.lat !== undefined) data.lat = input.lat;
  if (input.lng !== undefined) data.lng = input.lng;
  if (input.diet !== undefined) data.diet = input.diet;
  if (input.allergens !== undefined) data.allergens = normalizeAllergens(input.allergens);
  if (input.budget !== undefined) data.budget = input.budget;

  const updated = await prisma.user.update({
    where: { id: userId },
    data,
  });
  return toUserProfileDTO(updated);
}

/**
 * Mandatory competition endpoint logic for POST /api/eval/token.
 * Always creates a fresh isolated evaluation user with a random email & password hash,
 * stores preferences, and returns a signed JWT valid for both REST API and MCP server.
 */
export async function createEvalUserToken(input: z.infer<typeof EvalTokenRequestSchema>): Promise<{
  token: string;
  user: User;
}> {
  const nonce = crypto.randomUUID();
  const email = `eval_${nonce}@eval.twiggy.local`;
  const randomPassword = crypto.randomBytes(32).toString("base64url");
  const passwordHash = await hashPassword(randomPassword);

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      name: `Eval User (${input.diet})`,
      city: input.city,
      deliveryAddress: `Eval Delivery Point, ${input.city}`,
      diet: input.diet as Diet,
      allergens: normalizeAllergens(input.allergens),
      budget: input.budget,
      isEvalUser: true,
    },
  });

  const token = signAuthToken(user);
  return { token, user };
}
