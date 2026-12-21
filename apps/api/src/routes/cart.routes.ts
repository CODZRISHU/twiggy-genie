import type { FastifyInstance } from "fastify";
import { AddToCartSchema, UpdateCartItemSchema } from "@twiggy/shared";
import { requireAuth } from "../auth.js";
import {
  addToCart,
  clearCart,
  getCartDTO,
  removeCartItem,
  updateCartItem,
} from "../services/cart.service.js";

export async function cartRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/cart", async (request) => {
    const user = await requireAuth(request);
    const cart = await getCartDTO(user);
    return { cart };
  });

  app.post("/api/cart", async (request, reply) => {
    const user = await requireAuth(request);
    const cart = await getCartDTO(user);
    return reply.status(201).send({ cart });
  });

  app.post("/api/cart/items", async (request) => {
    const user = await requireAuth(request);
    const body = AddToCartSchema.parse(request.body);
    const cart = await addToCart(user, body);
    return { cart };
  });

  app.patch("/api/cart/items/:itemId", async (request) => {
    const user = await requireAuth(request);
    const { itemId } = request.params as { itemId: string };
    const body = UpdateCartItemSchema.parse(request.body);
    const cart = await updateCartItem(user, itemId, body.quantity);
    return { cart };
  });

  app.delete("/api/cart/items/:itemId", async (request) => {
    const user = await requireAuth(request);
    const { itemId } = request.params as { itemId: string };
    const cart = await removeCartItem(user, itemId);
    return { cart };
  });

  app.delete("/api/cart", async (request) => {
    const user = await requireAuth(request);
    const cart = await clearCart(user);
    return { cart };
  });
}
