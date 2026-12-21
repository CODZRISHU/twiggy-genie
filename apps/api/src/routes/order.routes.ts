import type { FastifyInstance } from "fastify";
import {
  CancelOrderRequestSchema,
  PlaceOrderRequestSchema,
  PreviewOrderRequestSchema,
} from "@twiggy/shared";
import { requireAuth } from "../auth.js";
import {
  cancelUserOrder,
  getUserOrder,
  listUserOrders,
  placeOrder,
  previewOrder,
} from "../services/order.service.js";

export async function orderRoutes(app: FastifyInstance): Promise<void> {
  app.post("/api/orders/preview", async (request) => {
    const user = await requireAuth(request);
    const body = PreviewOrderRequestSchema.parse(request.body ?? {});
    const preview = await previewOrder(user, body);
    return { preview };
  });

  app.post("/api/orders/place", async (request, reply) => {
    const user = await requireAuth(request);
    const body = PlaceOrderRequestSchema.parse(request.body ?? {});
    const order = await placeOrder(user, body);
    return reply.status(201).send({ order });
  });

  app.get("/api/orders", async (request) => {
    const user = await requireAuth(request);
    const orders = await listUserOrders(user);
    return { orders };
  });

  app.get("/api/orders/:id", async (request) => {
    const user = await requireAuth(request);
    const { id } = request.params as { id: string };
    const order = await getUserOrder(user, id);
    return { order };
  });

  app.post("/api/orders/:id/cancel", async (request) => {
    const user = await requireAuth(request);
    const { id } = request.params as { id: string };
    const body = CancelOrderRequestSchema.parse(request.body ?? {});
    const order = await cancelUserOrder(user, id, body.reason);
    return { order };
  });
}
