import { prisma, type User } from "@twiggy/database";
import {
  calculateEta,
  calculateOrderPricing,
  evaluateDishSafety,
  type AddToCartSchema,
  type CartDTO,
  type CartItemDTO,
  type Diet,
  type VegType,
} from "@twiggy/shared";
import type { z } from "zod";
import { env } from "../env.js";
import { Errors } from "../errors.js";
import { toRestaurantDTO } from "./mappers.js";

async function invalidatePendingConfirmations(userId: string): Promise<void> {
  await prisma.orderConfirmation.updateMany({
    where: { userId, status: "PENDING" },
    data: { status: "CANCELLED" },
  });
}

export async function getOrCreateCartRecord(userId: string) {
  let cart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      restaurant: true,
      items: {
        include: { dish: true },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: { userId },
      include: {
        restaurant: true,
        items: {
          include: { dish: true },
          orderBy: { createdAt: "asc" },
        },
      },
    });
  }

  return cart;
}

export async function getCartDTO(user: User): Promise<CartDTO> {
  const cart = await getOrCreateCartRecord(user.id);
  const safetyProfile = { diet: user.diet as Diet, allergens: user.allergens };

  const items: CartItemDTO[] = [];
  const safetyIssues: string[] = [];

  for (const ci of cart.items) {
    const safety = evaluateDishSafety(
      {
        id: ci.dish.id,
        name: ci.dish.name,
        vegType: ci.dish.vegType as VegType,
        jainFriendly: ci.dish.jainFriendly,
        allergens: ci.dish.allergens,
        allergenInfoKnown: ci.dish.allergenInfoKnown,
      },
      safetyProfile
    );
    if (!safety.safe) {
      safetyIssues.push(...safety.violations);
    }

    items.push({
      id: ci.id,
      dishId: ci.dish.id,
      restaurantId: ci.dish.restaurantId,
      name: ci.dish.name,
      vegType: ci.dish.vegType as VegType,
      jainFriendly: ci.dish.jainFriendly,
      spiceLevel: ci.dish.spiceLevel,
      allergens: ci.dish.allergens,
      unitPrice: ci.dish.price,
      quantity: ci.quantity,
      lineTotal: Math.round(ci.dish.price * ci.quantity * 100) / 100,
      prepMinutes: ci.dish.prepMinutes,
      isSafeForUser: safety.safe,
      safetyViolations: safety.violations,
    });
  }

  if (cart.restaurant && !cart.restaurant.isOpen) {
    safetyIssues.push(`RESTAURANT_CLOSED: "${cart.restaurant.name}" is currently closed.`);
  }

  const pricing = calculateOrderPricing(
    items.map((i) => ({
      dishId: i.dishId,
      unitPrice: i.unitPrice,
      quantity: i.quantity,
    }))
  );

  const eta =
    cart.restaurant && items.length > 0
      ? calculateEta({
          prepMinutes: Math.max(...items.map((i) => i.prepMinutes)),
          restaurantLat: cart.restaurant.lat,
          restaurantLng: cart.restaurant.lng,
          userLat: user.lat,
          userLng: user.lng,
          city: cart.restaurant.city,
          avgSpeedKmh: env.AVG_TRAVEL_SPEED_KMH,
        })
      : null;

  return {
    id: cart.id,
    restaurant: cart.restaurant ? toRestaurantDTO(cart.restaurant, { eta: eta ?? undefined }) : null,
    items,
    itemCount: items.reduce((sum, i) => sum + i.quantity, 0),
    pricing,
    eta,
    withinUserBudget: pricing.total <= user.budget,
    userBudget: user.budget,
    requiresHighValueConsent: pricing.total > env.HIGH_VALUE_THRESHOLD_INR,
    highValueThreshold: env.HIGH_VALUE_THRESHOLD_INR,
    safetyIssues,
  };
}

export async function addToCart(
  user: User,
  input: z.infer<typeof AddToCartSchema>
): Promise<CartDTO> {
  const dish = await prisma.dish.findUnique({
    where: { id: input.dishId },
    include: { restaurant: true },
  });

  if (!dish) {
    throw Errors.notFound("DISH_NOT_FOUND", `Dish "${input.dishId}" was not found.`);
  }

  // Backend guard #1: Restaurant availability
  if (!dish.restaurant.isOpen) {
    throw Errors.conflict(
      "RESTAURANT_CLOSED",
      `"${dish.restaurant.name}" (${dish.restaurant.id}) is currently closed and cannot accept orders.`
    );
  }

  // Backend guard #2: Dietary & Allergen safety
  const safety = evaluateDishSafety(
    {
      id: dish.id,
      name: dish.name,
      vegType: dish.vegType as VegType,
      jainFriendly: dish.jainFriendly,
      allergens: dish.allergens,
      allergenInfoKnown: dish.allergenInfoKnown,
    },
    { diet: user.diet as Diet, allergens: user.allergens }
  );

  if (!safety.safe) {
    throw Errors.unprocessable(
      "SAFETY_VIOLATION",
      safety.violations.join(" "),
      {
        dishId: dish.id,
        dishName: dish.name,
        dietOk: safety.dietOk,
        allergensOk: safety.allergensOk,
        matchedAllergens: safety.matchedAllergens,
        violations: safety.violations,
      }
    );
  }

  const cart = await getOrCreateCartRecord(user.id);

  // Enforce single-restaurant cart
  if (cart.restaurantId && cart.restaurantId !== dish.restaurantId && cart.items.length > 0) {
    if (!input.replaceCart) {
      throw Errors.conflict(
        "DIFFERENT_RESTAURANT",
        `Your cart already contains items from "${cart.restaurant?.name ?? cart.restaurantId}". Clear cart or pass replaceCart: true to switch to "${dish.restaurant.name}".`,
        {
          currentRestaurantId: cart.restaurantId,
          newRestaurantId: dish.restaurantId,
        }
      );
    }
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
  }

  // Update cart restaurant if empty or replaced
  if (cart.restaurantId !== dish.restaurantId) {
    await prisma.cart.update({
      where: { id: cart.id },
      data: { restaurantId: dish.restaurantId },
    });
  }

  const existingItem = await prisma.cartItem.findUnique({
    where: { cartId_dishId: { cartId: cart.id, dishId: dish.id } },
  });

  if (existingItem) {
    const newQty = existingItem.quantity + input.quantity;
    if (newQty > 50) {
      throw Errors.badRequest("MAX_QUANTITY_EXCEEDED", "Maximum quantity per dish is 50.");
    }
    await prisma.cartItem.update({
      where: { id: existingItem.id },
      data: { quantity: newQty },
    });
  } else {
    await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        dishId: dish.id,
        quantity: input.quantity,
      },
    });
  }

  // Any cart mutation invalidates pending confirmation tokens
  await invalidatePendingConfirmations(user.id);

  return getCartDTO(user);
}

export async function updateCartItem(
  user: User,
  itemId: string,
  quantity: number
): Promise<CartDTO> {
  const cart = await getOrCreateCartRecord(user.id);
  const item = cart.items.find((i) => i.id === itemId || i.dishId === itemId);
  if (!item) {
    throw Errors.notFound("CART_ITEM_NOT_FOUND", "Item not found in your cart.");
  }

  await prisma.cartItem.update({
    where: { id: item.id },
    data: { quantity },
  });

  await invalidatePendingConfirmations(user.id);
  return getCartDTO(user);
}

export async function removeCartItem(user: User, itemId: string): Promise<CartDTO> {
  const cart = await getOrCreateCartRecord(user.id);
  const item = cart.items.find((i) => i.id === itemId || i.dishId === itemId);
  if (!item) {
    throw Errors.notFound("CART_ITEM_NOT_FOUND", "Item not found in your cart.");
  }

  await prisma.cartItem.delete({ where: { id: item.id } });

  const remaining = await prisma.cartItem.count({ where: { cartId: cart.id } });
  if (remaining === 0) {
    await prisma.cart.update({
      where: { id: cart.id },
      data: { restaurantId: null },
    });
  }

  await invalidatePendingConfirmations(user.id);
  return getCartDTO(user);
}

export async function clearCart(user: User): Promise<CartDTO> {
  const cart = await getOrCreateCartRecord(user.id);
  await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
  await prisma.cart.update({
    where: { id: cart.id },
    data: { restaurantId: null },
  });
  await invalidatePendingConfirmations(user.id);
  return getCartDTO(user);
}
