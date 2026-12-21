import bcrypt from "bcryptjs";
import jwt, { type SignOptions } from "jsonwebtoken";
import type { FastifyReply, FastifyRequest } from "fastify";
import { prisma, type User } from "@twiggy/database";
import { AUTH_COOKIE_NAME, env } from "./env.js";
import { Errors } from "./errors.js";

const BCRYPT_ROUNDS = 10;

export interface JwtClaims {
  sub: string;
  email: string;
  isEvalUser: boolean;
  iss?: string;
  aud?: string;
  iat?: number;
  exp?: number;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function signAuthToken(user: Pick<User, "id" | "email" | "isEvalUser">): string {
  const options: SignOptions = {
    algorithm: "HS256",
    issuer: env.JWT_ISSUER,
    audience: env.JWT_AUDIENCE,
    expiresIn: env.JWT_EXPIRES_IN as SignOptions["expiresIn"],
    subject: user.id,
  };
  return jwt.sign(
    {
      email: user.email,
      isEvalUser: user.isEvalUser,
    },
    env.JWT_SECRET,
    options
  );
}

export function verifyAuthToken(token: string): JwtClaims {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });
    if (typeof decoded === "string" || !decoded.sub) {
      throw Errors.unauthorized("Invalid token payload", "INVALID_TOKEN");
    }
    return decoded as JwtClaims;
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw Errors.unauthorized("Authentication token has expired", "TOKEN_EXPIRED");
    }
    throw Errors.unauthorized("Invalid authentication token", "INVALID_TOKEN");
  }
}

export function extractTokenFromRequest(request: FastifyRequest): string | null {
  const authHeader = request.headers.authorization;
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookieToken = request.cookies?.[AUTH_COOKIE_NAME];
  if (cookieToken && cookieToken.trim()) {
    return cookieToken.trim();
  }
  return null;
}

export function setAuthCookie(reply: FastifyReply, token: string): void {
  reply.setCookie(AUTH_COOKIE_NAME, token, {
    path: "/",
    httpOnly: true,
    secure: env.COOKIE_SECURE || env.NODE_ENV === "production",
    sameSite: env.COOKIE_SAME_SITE,
    maxAge: 60 * 60 * 24 * 7, // 7 days
  });
}

export function clearAuthCookie(reply: FastifyReply): void {
  reply.clearCookie(AUTH_COOKIE_NAME, {
    path: "/",
    httpOnly: true,
    secure: env.COOKIE_SECURE || env.NODE_ENV === "production",
    sameSite: env.COOKIE_SAME_SITE,
  });
}

declare module "fastify" {
  interface FastifyRequest {
    authUser?: User;
  }
}

export async function requireAuth(request: FastifyRequest): Promise<User> {
  const token = extractTokenFromRequest(request);
  if (!token) {
    throw Errors.unauthorized("Missing Bearer token or session cookie", "MISSING_TOKEN");
  }
  const claims = verifyAuthToken(token);
  const user = await prisma.user.findUnique({ where: { id: claims.sub } });
  if (!user) {
    throw Errors.unauthorized("User account no longer exists", "USER_NOT_FOUND");
  }
  request.authUser = user;
  return user;
}

export async function optionalAuth(request: FastifyRequest): Promise<User | null> {
  const token = extractTokenFromRequest(request);
  if (!token) return null;
  try {
    const claims = verifyAuthToken(token);
    const user = await prisma.user.findUnique({ where: { id: claims.sub } });
    if (user) {
      request.authUser = user;
      return user;
    }
    return null;
  } catch {
    return null;
  }
}
