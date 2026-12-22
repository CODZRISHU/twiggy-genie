import crypto from "node:crypto";
import { prisma, type User } from "@twiggy/database";
import {
  CANCELLABLE_ORDER_STATUSES,
  calculateEta,
  calculateOrderPricing,
  canonicalizeOrderSnapshot,
  evaluateDishSafety,
  type Diet,
  type OrderDTO,
  type OrderPreviewDTO,
  type OrderStatus,
  type PlaceOrderRequestSchema,
  type PreviewOrderRequestSchema,
  type VegType,
} from "@twiggy/shared";
import type { z } from "zod";
import { env } from "../env.js";
import { Errors } from "../errors.js";
import { getOrCreateCartRecord } from "./cart.service.js";
import { toOrderDTO } from "./mappers.js";

function sha256(content: string): string {
  return crypto.createHash("sha256").update(content, "utf8").digest("hex");
}

function generateConfirmationCode(): string {
  return `cnf_${crypto.randomBytes(24).toString("base64url")}`;
}

function generateOrderNumber(): string {
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  const stamp = Date.now().toString(36).toUpperCase().slice(-5);
  return `TWG-${stamp}-${rand}`;
}

function isMongoWriteConflictError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: string }).code;
  const message = (err as { message?: string }).message ?? "";
  return code === "P2034" || /write conflict|deadlock/i.test(message);
}

function isMongoReplicaTransactionError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = (err as { code?: string }).code;
  const message = (err as { message?: string }).message ?? "";
  return code === "P2031" || /replica set|transactions are not supported/i.test(message);
}

/**
 * Step 1 of secure order confirmation:
 * Validates cart, restaurant availability, diet & allergen safety, calculates authoritative pricing & ETA,
 * generates a cryptographically random confirmationId bound to user + cartHash with 5-minute TTL.
 */
export async function previewOrder(
  user: User,
  input: z.infer<typeof PreviewOrderRequestSchema> = {}
): Promise<OrderPreviewDTO> {
  const cart = await getOrCreateCartRecord(user.id);
  if (!cart.restaurant || cart.items.length === 0) {
    throw Errors.badRequest("EMPTY_CART", "Your cart is empty. Add items before previewing an order.");
  }

  // Re-fetch live restaurant & dishes from DB (never trust cached/stale prices)
  const restaurant = await prisma.restaurant.findUnique({ where: { id: cart.restaurantId! } });
  if (!restaurant) {
    throw Errors.notFound("RESTAURANT_NOT_FOUND", "Restaurant in cart no longer exists.");
  }
  if (!restaurant.isOpen) {
    throw Errors.conflict(
      "RESTAURANT_CLOSED",
      `"${restaurant.name}" (${restaurant.id}) is currently closed and cannot accept orders.`
    );
  }

  const safetyProfile = { diet: user.diet as Diet, allergens: user.allergens };
  const allViolations: string[] = [];
  const snapshotItems: Array<{
    dishId: string;
    name: string;
    vegType: VegType;
    jainFriendly: boolean;
    allergens: string[];
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    prepMinutes: number;
  }> = [];

  for (const ci of cart.items) {
    const liveDish = await prisma.dish.findUnique({ where: { id: ci.dishId } });
    if (!liveDish) {
      throw Errors.conflict("DISH_UNAVAILABLE", `Dish "${ci.dishId}" is no longer available.`);
    }

    const safety = evaluateDishSafety(
      {
        id: liveDish.id,
        name: liveDish.name,
        vegType: liveDish.vegType as VegType,
        jainFriendly: liveDish.jainFriendly,
        allergens: liveDish.allergens,
        allergenInfoKnown: liveDish.allergenInfoKnown,
      },
      safetyProfile
    );
    if (!safety.safe) {
      allViolations.push(...safety.violations);
    }

    snapshotItems.push({
      dishId: liveDish.id,
      name: liveDish.name,
      vegType: liveDish.vegType as VegType,
      jainFriendly: liveDish.jainFriendly,
      allergens: liveDish.allergens,
      quantity: ci.quantity,
      unitPrice: liveDish.price,
      lineTotal: Math.round(liveDish.price * ci.quantity * 100) / 100,
      prepMinutes: liveDish.prepMinutes,
    });
  }

  if (allViolations.length > 0) {
    throw Errors.unprocessable(
      "SAFETY_VIOLATION",
      `Order blocked by safety checks: ${allViolations.join(" ")}`,
      { violations: allViolations }
    );
  }

  // Delivery address is bound strictly to authenticated user profile (or explicit user input)
  const deliveryAddress =
    input.deliveryAddress?.trim() ||
    user.deliveryAddress?.trim() ||
    `${user.city} City Center`;

  const pricing = calculateOrderPricing(
    snapshotItems.map((i) => ({
      dishId: i.dishId,
      unitPrice: i.unitPrice,
      quantity: i.quantity,
    }))
  );

  const eta = calculateEta({
    prepMinutes: Math.max(...snapshotItems.map((i) => i.prepMinutes)),
    restaurantLat: restaurant.lat,
    restaurantLng: restaurant.lng,
    userLat: user.lat,
    userLng: user.lng,
    city: restaurant.city,
    avgSpeedKmh: env.AVG_TRAVEL_SPEED_KMH,
  });

  const requiresHighValueConsent = pricing.total > env.HIGH_VALUE_THRESHOLD_INR;
  const withinUserBudget = pricing.total <= user.budget;
  const warnings: string[] = [];

  if (!withinUserBudget) {
    warnings.push(
      `Order total (₹${pricing.total.toFixed(2)}) exceeds your default budget of ₹${user.budget.toFixed(2)}.`
    );
  }
  if (requiresHighValueConsent) {
    warnings.push(
      `High-value order: Total exceeds ₹${env.HIGH_VALUE_THRESHOLD_INR.toLocaleString("en-IN")}. Please confirm explicitly before placing this order.`
    );
  }
  if (eta.etaSource !== "exact_coordinates") {
    warnings.push(eta.note);
  }

  const cartHash = sha256(
    canonicalizeOrderSnapshot({
      userId: user.id,
      restaurantId: restaurant.id,
      deliveryAddress,
      subtotal: pricing.subtotal,
      deliveryFee: pricing.deliveryFee,
      tax: pricing.tax,
      total: pricing.total,
      items: snapshotItems.map((i) => ({
        dishId: i.dishId,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
      })),
    })
  );

  // Cancel any stale pending confirmations for this user
  await prisma.orderConfirmation.updateMany({
    where: { userId: user.id, status: "PENDING" },
    data: { status: "CANCELLED" },
  });

  const ttlMs = env.CONFIRMATION_TTL_MINUTES * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttlMs);
  const confirmationCode = generateConfirmationCode();

  await prisma.orderConfirmation.create({
    data: {
      confirmationCode,
      userId: user.id,
      restaurantId: restaurant.id,
      deliveryAddress,
      items: snapshotItems.map((i) => ({
        dishId: i.dishId,
        name: i.name,
        vegType: i.vegType,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        lineTotal: i.lineTotal,
      })),
      subtotal: pricing.subtotal,
      deliveryFee: pricing.deliveryFee,
      tax: pricing.tax,
      total: pricing.total,
      cartHash,
      requiresHighValueConsent,
      highValueConfirmed: Boolean(requiresHighValueConsent && input.confirmHighValue),
      status: "PENDING",
      expiresAt,
    },
  });

  const itemSummary = snapshotItems.map((i) => `${i.quantity}x ${i.name}`).join(", ");
  const confirmationPrompt = requiresHighValueConsent
    ? `This high-value order (${itemSummary}) from ${restaurant.name} totals ₹${pricing.total.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(pricing.total) ? 0 : 2, maximumFractionDigits: 2 })} (exceeds ₹${env.HIGH_VALUE_THRESHOLD_INR.toLocaleString("en-IN")}). Please explicitly confirm you want to place this order with high-value consent.`
    : `Ready to place your order (${itemSummary}) from ${restaurant.name} to "${deliveryAddress}" for ₹${pricing.total.toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(pricing.total) ? 0 : 2, maximumFractionDigits: 2 })} (ETA ~${eta.totalMinutes} mins). Do you confirm?`;

  return {
    confirmationId: confirmationCode,
    expiresAt: expiresAt.toISOString(),
    expiresInSeconds: Math.floor(ttlMs / 1000),
    restaurant: {
      id: restaurant.id,
      name: restaurant.name,
      city: restaurant.city,
      cuisine: restaurant.cuisine,
      isOpen: restaurant.isOpen,
    },
    items: snapshotItems.map((i) => ({
      dishId: i.dishId,
      name: i.name,
      vegType: i.vegType,
      jainFriendly: i.jainFriendly,
      allergens: i.allergens,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      lineTotal: i.lineTotal,
    })),
    pricing,
    deliveryAddress,
    eta,
    safetyStatus: {
      dietOk: true,
      allergensOk: true,
      restaurantOpen: true,
      withinUserBudget,
      requiresHighValueConsent,
      highValueThreshold: env.HIGH_VALUE_THRESHOLD_INR,
      warnings,
    },
    confirmationPrompt,
  };
}

/**
 * Step 2 of secure order confirmation:
 * Independently validates confirmationId, ownership, expiry, single-use status,
 * live cart hash, live prices, restaurant availability, diet & allergen safety,
 * and high-value (>₹2,000) consent — then consumes confirmation atomically.
 */
export async function placeOrder(
  user: User,
  input: z.infer<typeof PlaceOrderRequestSchema>
): Promise<OrderDTO> {
  if (!input.confirmationId || !input.confirmationId.trim()) {
    throw Errors.badRequest(
      "MISSING_CONFIRMATION",
      "A valid confirmationId from preview_order is required before placing an order."
    );
  }

  const conf = await prisma.orderConfirmation.findUnique({
    where: { confirmationCode: input.confirmationId.trim() },
  });

  if (!conf) {
    throw Errors.notFound(
      "INVALID_CONFIRMATION",
      "Invalid confirmation ID. Please call preview_order to generate a fresh confirmation."
    );
  }

  // User isolation: prevent cross-user confirmation usage
  if (conf.userId !== user.id) {
    throw Errors.forbidden(
      "This confirmation ID does not belong to the authenticated user.",
      "CONFIRMATION_USER_MISMATCH"
    );
  }

  if (conf.status === "CONSUMED") {
    throw Errors.conflict(
      "CONFIRMATION_ALREADY_USED",
      "This confirmation ID has already been used to place an order."
    );
  }

  if (conf.status === "CANCELLED") {
    throw Errors.conflict(
      "CONFIRMATION_INVALIDATED",
      "This confirmation ID was invalidated (likely due to a cart change or newer preview). Please preview your order again."
    );
  }

  const now = new Date();
  if (conf.status === "EXPIRED" || conf.expiresAt <= now) {
    if (conf.status !== "EXPIRED") {
      await prisma.orderConfirmation.updateMany({
        where: { id: conf.id, status: "PENDING" },
        data: { status: "EXPIRED" },
      });
    }
    throw Errors.gone(
      "CONFIRMATION_EXPIRED",
      "This confirmation ID has expired. Please call preview_order again."
    );
  }

  // Re-fetch live cart, live dishes, and live restaurant
  const cart = await getOrCreateCartRecord(user.id);
  if (!cart.restaurantId || cart.items.length === 0) {
    throw Errors.conflict(
      "CART_CHANGED",
      "Your cart is empty or has changed since preview_order. Please preview again."
    );
  }

  if (cart.restaurantId !== conf.restaurantId) {
    throw Errors.conflict(
      "CART_CHANGED",
      "Your cart restaurant changed since preview_order. Please preview again."
    );
  }

  const liveRestaurant = await prisma.restaurant.findUnique({ where: { id: conf.restaurantId } });
  if (!liveRestaurant || !liveRestaurant.isOpen) {
    throw Errors.conflict(
      "RESTAURANT_CLOSED",
      `"${liveRestaurant?.name ?? conf.restaurantId}" is now closed and cannot accept orders.`
    );
  }

  const safetyProfile = { diet: user.diet as Diet, allergens: user.allergens };
  const liveItems: Array<{
    dishId: string;
    name: string;
    vegType: VegType;
    quantity: number;
    unitPrice: number;
    lineTotal: number;
    prepMinutes: number;
  }> = [];
  const safetyViolations: string[] = [];

  for (const ci of cart.items) {
    const liveDish = await prisma.dish.findUnique({ where: { id: ci.dishId } });
    if (!liveDish) {
      throw Errors.conflict("DISH_UNAVAILABLE", `Dish "${ci.dishId}" is no longer available.`);
    }
    const safety = evaluateDishSafety(
      {
        id: liveDish.id,
        name: liveDish.name,
        vegType: liveDish.vegType as VegType,
        jainFriendly: liveDish.jainFriendly,
        allergens: liveDish.allergens,
        allergenInfoKnown: liveDish.allergenInfoKnown,
      },
      safetyProfile
    );
    if (!safety.safe) {
      safetyViolations.push(...safety.violations);
    }
    liveItems.push({
      dishId: liveDish.id,
      name: liveDish.name,
      vegType: liveDish.vegType as VegType,
      quantity: ci.quantity,
      unitPrice: liveDish.price,
      lineTotal: Math.round(liveDish.price * ci.quantity * 100) / 100,
      prepMinutes: liveDish.prepMinutes,
    });
  }

  if (safetyViolations.length > 0) {
    throw Errors.unprocessable(
      "SAFETY_VIOLATION",
      `Order blocked by safety checks: ${safetyViolations.join(" ")}`,
      { violations: safetyViolations }
    );
  }

  const livePricing = calculateOrderPricing(
    liveItems.map((i) => ({
      dishId: i.dishId,
      unitPrice: i.unitPrice,
      quantity: i.quantity,
    }))
  );

  const liveHash = sha256(
    canonicalizeOrderSnapshot({
      userId: user.id,
      restaurantId: liveRestaurant.id,
      deliveryAddress: conf.deliveryAddress,
      subtotal: livePricing.subtotal,
      deliveryFee: livePricing.deliveryFee,
      tax: livePricing.tax,
      total: livePricing.total,
      items: liveItems.map((i) => ({
        dishId: i.dishId,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
      })),
    })
  );

  if (liveHash !== conf.cartHash) {
    throw Errors.conflict(
      "CART_OR_PRICE_CHANGED",
      "Your cart items, quantities, or dish prices changed after preview_order. Please call preview_order again."
    );
  }

  // High-value (> ₹2,000) additional explicit consent enforcement
  if (
    livePricing.total > env.HIGH_VALUE_THRESHOLD_INR &&
    !conf.highValueConfirmed &&
    !input.confirmHighValue
  ) {
    throw Errors.preconditionRequired(
      "HIGH_VALUE_CONFIRMATION_REQUIRED",
      `Order total ₹${livePricing.total.toFixed(2)} exceeds ₹${env.HIGH_VALUE_THRESHOLD_INR}. Explicit additional confirmation (confirmHighValue: true) is required.`,
      {
        total: livePricing.total,
        threshold: env.HIGH_VALUE_THRESHOLD_INR,
      }
    );
  }

  const eta = calculateEta({
    prepMinutes: Math.max(...liveItems.map((i) => i.prepMinutes)),
    restaurantLat: liveRestaurant.lat,
    restaurantLng: liveRestaurant.lng,
    userLat: user.lat,
    userLng: user.lng,
    city: liveRestaurant.city,
    avgSpeedKmh: env.AVG_TRAVEL_SPEED_KMH,
  });

  const orderNumber = generateOrderNumber();
  const nextStatusAt = new Date(Date.now() + env.ORDER_SIMULATOR_TICK_MS);
  const orderData = {
    orderNumber,
    userId: user.id,
    restaurantId: liveRestaurant.id,
    restaurantName: liveRestaurant.name,
    city: liveRestaurant.city,
    status: "PLACED",
    deliveryAddress: conf.deliveryAddress,
    subtotal: livePricing.subtotal,
    deliveryFee: livePricing.deliveryFee,
    tax: livePricing.tax,
    total: livePricing.total,
    etaMinutes: eta.totalMinutes,
    etaSource: eta.etaSource,
    items: liveItems.map((i) => ({
      dishId: i.dishId,
      name: i.name,
      vegType: i.vegType,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      lineTotal: i.lineTotal,
    })),
    events: [
      {
        status: "PLACED",
        message: "Order placed and verified with secure confirmation token.",
        timestamp: now,
      },
    ],
    confirmationCode: conf.confirmationCode,
    nextStatusAt,
  };

  // Try multi-document transaction first (MongoDB Atlas / replica set).
  // Fall back safely to atomic conditional updateMany claim if standalone local mongod (P2031).
  let createdOrder;
  try {
    createdOrder = await prisma.$transaction(async (tx) => {
      const claim = await tx.orderConfirmation.updateMany({
        where: {
          id: conf.id,
          userId: user.id,
          status: "PENDING",
          expiresAt: { gt: now },
        },
        data: {
          status: "CONSUMED",
          consumedAt: now,
          highValueConfirmed: conf.highValueConfirmed || Boolean(input.confirmHighValue),
        },
      });
      if (claim.count !== 1) {
        throw Errors.conflict(
          "CONFIRMATION_ALREADY_USED",
          "This confirmation ID has already been consumed or expired."
        );
      }

      const order = await tx.order.create({ data: orderData });
      await tx.orderConfirmation.update({
        where: { id: conf.id },
        data: { orderId: order.id },
      });
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      await tx.cart.update({
        where: { id: cart.id },
        data: { restaurantId: null },
      });
      return order;
    });
  } catch (err) {
    if (isMongoWriteConflictError(err)) {
      throw Errors.conflict(
        "CONFIRMATION_ALREADY_USED",
        "Concurrent duplicate request rejected: this confirmation ID is already being processed or consumed."
      );
    }
    if (!isMongoReplicaTransactionError(err)) {
      throw err;
    }
    // Atomic single-document claim prevents concurrent duplicate orders even on standalone MongoDB
    const claim = await prisma.orderConfirmation.updateMany({
      where: {
        id: conf.id,
        userId: user.id,
        status: "PENDING",
        expiresAt: { gt: now },
      },
      data: {
        status: "CONSUMED",
        consumedAt: now,
        highValueConfirmed: conf.highValueConfirmed || Boolean(input.confirmHighValue),
      },
    });
    if (claim.count !== 1) {
      throw Errors.conflict(
        "CONFIRMATION_ALREADY_USED",
        "This confirmation ID has already been consumed or expired."
      );
    }

    try {
      createdOrder = await prisma.order.create({ data: orderData });
      await prisma.orderConfirmation.update({
        where: { id: conf.id },
        data: { orderId: createdOrder.id },
      });
      await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
      await prisma.cart.update({
        where: { id: cart.id },
        data: { restaurantId: null },
      });
    } catch (createErr) {
      // Compensating rollback if order creation failed
      await prisma.orderConfirmation.updateMany({
        where: { id: conf.id, orderId: null },
        data: { status: "PENDING", consumedAt: null },
      });
      throw createErr;
    }
  }

  return toOrderDTO(createdOrder);
}

export async function listUserOrders(user: User): Promise<OrderDTO[]> {
  const orders = await prisma.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  return orders.map(toOrderDTO);
}

export async function getUserOrder(user: User, orderIdOrNumber: string): Promise<OrderDTO> {
  const isObjectId = /^[a-f0-9]{24}$/i.test(orderIdOrNumber);
  const order = await prisma.order.findFirst({
    where: isObjectId
      ? { OR: [{ id: orderIdOrNumber }, { orderNumber: orderIdOrNumber }] }
      : { orderNumber: orderIdOrNumber },
  });

  if (!order) {
    throw Errors.notFound("ORDER_NOT_FOUND", `Order "${orderIdOrNumber}" was not found.`);
  }
  if (order.userId !== user.id) {
    throw Errors.forbidden("You do not have permission to view this order.", "ORDER_USER_MISMATCH");
  }

  return toOrderDTO(order);
}

export async function cancelUserOrder(
  user: User,
  orderIdOrNumber: string,
  reason?: string
): Promise<OrderDTO> {
  const isObjectId = /^[a-f0-9]{24}$/i.test(orderIdOrNumber);
  const order = await prisma.order.findFirst({
    where: isObjectId
      ? { OR: [{ id: orderIdOrNumber }, { orderNumber: orderIdOrNumber }] }
      : { orderNumber: orderIdOrNumber },
  });

  if (!order) {
    throw Errors.notFound("ORDER_NOT_FOUND", `Order "${orderIdOrNumber}" was not found.`);
  }
  if (order.userId !== user.id) {
    throw Errors.forbidden("You do not have permission to cancel this order.", "ORDER_USER_MISMATCH");
  }

  if (!CANCELLABLE_ORDER_STATUSES.includes(order.status as OrderStatus)) {
    throw Errors.conflict(
      "ORDER_NOT_CANCELLABLE",
      `Orders in "${order.status}" state cannot be cancelled. Only PLACED or ACCEPTED orders can be cancelled.`
    );
  }

  const cancelReason = reason?.trim() || "Cancelled by user";
  const now = new Date();
  const updated = await prisma.order.update({
    where: { id: order.id },
    data: {
      status: "CANCELLED",
      cancellationReason: cancelReason,
      nextStatusAt: null,
      events: {
        push: {
          status: "CANCELLED",
          message: `Order cancelled: ${cancelReason}`,
          timestamp: now,
        },
      },
    },
  });

  return toOrderDTO(updated);
}

const NEXT_STATUS_MAP: Record<string, { next: OrderStatus; message: string } | undefined> = {
  PLACED: { next: "ACCEPTED", message: "Restaurant accepted your order." },
  ACCEPTED: { next: "PREPARING", message: "Chef has started preparing your dishes." },
  PREPARING: { next: "OUT_FOR_DELIVERY", message: "Delivery partner picked up your order." },
  OUT_FOR_DELIVERY: { next: "DELIVERED", message: "Order delivered. Enjoy your meal!" },
};

/** Advance due active orders through the lifecycle (used by background simulator & tests). */
export async function advanceActiveOrders(force = false): Promise<number> {
  const now = new Date();
  const activeOrders = await prisma.order.findMany({
    where: {
      status: { in: ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY"] },
      ...(force ? {} : { nextStatusAt: { lte: now } }),
    },
    take: 50,
  });

  let advanced = 0;
  for (const order of activeOrders) {
    const step = NEXT_STATUS_MAP[order.status];
    if (!step) continue;

    const nextAt =
      step.next === "DELIVERED" ? null : new Date(now.getTime() + env.ORDER_SIMULATOR_TICK_MS);

    await prisma.order.update({
      where: { id: order.id },
      data: {
        status: step.next,
        nextStatusAt: nextAt,
        events: {
          push: {
            status: step.next,
            message: step.message,
            timestamp: now,
          },
        },
      },
    });
    advanced++;
  }

  // Also sweep expired pending confirmations
  await prisma.orderConfirmation.updateMany({
    where: { status: "PENDING", expiresAt: { lte: now } },
    data: { status: "EXPIRED" },
  });

  return advanced;
}
