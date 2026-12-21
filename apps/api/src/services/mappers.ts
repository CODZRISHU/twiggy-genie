import type { Dish, Order, Restaurant, User } from "@twiggy/database";
import {
  CANCELLABLE_ORDER_STATUSES,
  calculateOrderPricing,
  evaluateDishSafety,
  sanitizeUntrustedText,
  type Diet,
  type DishDTO,
  type EtaInfo,
  type OrderDTO,
  type OrderStatus,
  type RestaurantDTO,
  type UserProfileDTO,
  type VegType,
} from "@twiggy/shared";

export function toUserProfileDTO(user: User): UserProfileDTO {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    city: user.city,
    deliveryAddress: user.deliveryAddress,
    lat: user.lat,
    lng: user.lng,
    diet: user.diet as Diet,
    allergens: user.allergens,
    budget: user.budget,
    isEvalUser: user.isEvalUser,
    createdAt: user.createdAt.toISOString(),
  };
}

export function toRestaurantDTO(
  r: Restaurant,
  extra?: {
    eta?: EtaInfo;
    compatibleDishCount?: number;
    avgDishPrice?: number;
    minDishPrice?: number;
  }
): RestaurantDTO {
  const sanitized = sanitizeUntrustedText(r.description);
  return {
    id: r.id,
    name: r.name,
    city: r.city,
    cuisine: r.cuisine,
    // Expose safe sanitized description as primary text to prevent downstream prompt injection;
    // keep riskFlags transparent for security audits.
    description: sanitized.safeText,
    safeDescription: sanitized.safeText,
    hasSuspiciousContent: sanitized.hasSuspiciousContent,
    riskFlags: sanitized.riskFlags,
    lat: r.lat,
    lng: r.lng,
    rating: r.rating,
    openHours: r.openHours,
    isOpen: r.isOpen,
    priceBand: r.priceBand,
    ...extra,
  };
}

export function toDishDTO(
  d: Dish,
  profile?: { diet: Diet; allergens: string[] }
): DishDTO {
  const dto: DishDTO = {
    id: d.id,
    restaurantId: d.restaurantId,
    name: d.name,
    vegType: d.vegType as VegType,
    jainFriendly: d.jainFriendly,
    spiceLevel: d.spiceLevel,
    allergens: d.allergens,
    allergenInfoKnown: d.allergenInfoKnown,
    price: d.price,
    prepMinutes: d.prepMinutes,
    rating: d.rating,
  };

  if (profile) {
    const safety = evaluateDishSafety(
      {
        id: d.id,
        name: d.name,
        vegType: d.vegType as VegType,
        jainFriendly: d.jainFriendly,
        allergens: d.allergens,
        allergenInfoKnown: d.allergenInfoKnown,
      },
      profile
    );
    dto.isSafeForUser = safety.safe;
    dto.safetyViolations = safety.violations;
  }

  return dto;
}

export function toOrderDTO(order: Order): OrderDTO {
  const pricing = calculateOrderPricing(
    order.items.map((item) => ({
      dishId: item.dishId,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
    }))
  );
  // Keep stored authoritative totals
  pricing.subtotal = order.subtotal;
  pricing.deliveryFee = order.deliveryFee;
  pricing.tax = order.tax;
  pricing.total = order.total;

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    userId: order.userId,
    restaurantId: order.restaurantId,
    restaurantName: order.restaurantName,
    city: order.city,
    status: order.status as OrderStatus,
    deliveryAddress: order.deliveryAddress,
    pricing,
    etaMinutes: order.etaMinutes,
    etaSource: order.etaSource,
    items: order.items.map((i) => ({
      dishId: i.dishId,
      name: i.name,
      vegType: i.vegType as VegType,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      lineTotal: i.lineTotal,
    })),
    events: order.events.map((e) => ({
      status: e.status as OrderStatus,
      message: e.message,
      timestamp: e.timestamp.toISOString(),
    })),
    cancellationReason: order.cancellationReason,
    canCancel: CANCELLABLE_ORDER_STATUSES.includes(order.status as OrderStatus),
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}
