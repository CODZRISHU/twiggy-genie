import {
  DELIVERY_FEE_LOW_INR,
  DELIVERY_FEE_MID_INR,
  FREE_DELIVERY_THRESHOLD_INR,
  TAX_RATE,
} from "./constants.js";
import type { CartPricing } from "./schemas.js";

export interface PricedLineItem {
  dishId: string;
  unitPrice: number;
  quantity: number;
}

/**
 * Compute authoritative server-side order pricing.
 * Always called on the backend with live database prices.
 */
export function calculateOrderPricing(items: PricedLineItem[]): CartPricing {
  const subtotal = Math.round(
    items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0) * 100
  ) / 100;

  if (subtotal <= 0) {
    return {
      subtotal: 0,
      deliveryFee: 0,
      tax: 0,
      total: 0,
      freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD_INR,
      amountForFreeDelivery: FREE_DELIVERY_THRESHOLD_INR,
    };
  }

  const deliveryFee =
    subtotal >= FREE_DELIVERY_THRESHOLD_INR
      ? 0
      : subtotal >= 300
        ? DELIVERY_FEE_MID_INR
        : DELIVERY_FEE_LOW_INR;

  const tax = Math.round(subtotal * TAX_RATE * 100) / 100;
  const total = Math.round((subtotal + deliveryFee + tax) * 100) / 100;
  const amountForFreeDelivery = Math.max(
    0,
    Math.round((FREE_DELIVERY_THRESHOLD_INR - subtotal) * 100) / 100
  );

  return {
    subtotal,
    deliveryFee,
    tax,
    total,
    freeDeliveryThreshold: FREE_DELIVERY_THRESHOLD_INR,
    amountForFreeDelivery,
  };
}

/** Build a canonical deterministic string representation of an order snapshot for hashing. */
export function canonicalizeOrderSnapshot(input: {
  userId: string;
  restaurantId: string;
  deliveryAddress: string;
  subtotal: number;
  deliveryFee: number;
  tax: number;
  total: number;
  items: Array<{ dishId: string; quantity: number; unitPrice: number }>;
}): string {
  const sortedItems = [...input.items]
    .sort((a, b) => a.dishId.localeCompare(b.dishId))
    .map((item) => ({
      dishId: item.dishId,
      quantity: item.quantity,
      unitPrice: Number(item.unitPrice.toFixed(2)),
    }));

  return JSON.stringify({
    userId: input.userId,
    restaurantId: input.restaurantId,
    deliveryAddress: input.deliveryAddress.trim(),
    subtotal: Number(input.subtotal.toFixed(2)),
    deliveryFee: Number(input.deliveryFee.toFixed(2)),
    tax: Number(input.tax.toFixed(2)),
    total: Number(input.total.toFixed(2)),
    items: sortedItems,
  });
}
