import { prisma, type User } from "@twiggy/database";
import {
  calculateEta,
  evaluateDishSafety,
  normalizeAllergens,
  type Diet,
  type DishDTO,
  type MenuQuerySchema,
  type RestaurantDTO,
  type RestaurantSearchQuerySchema,
  type VegType,
} from "@twiggy/shared";
import type { z } from "zod";
import { env } from "../env.js";
import { Errors } from "../errors.js";
import { toDishDTO, toRestaurantDTO } from "./mappers.js";

function parseAllergenParam(value: string | string[] | undefined): string[] {
  if (!value) return [];
  const raw = Array.isArray(value) ? value : value.split(",");
  return normalizeAllergens(raw);
}

export async function searchRestaurants(
  query: z.infer<typeof RestaurantSearchQuerySchema>,
  user?: User | null
): Promise<{ restaurants: RestaurantDTO[]; total: number }> {
  const where: Record<string, unknown> = {};

  if (query.city) {
    where.city = { equals: query.city, mode: "insensitive" };
  }
  if (query.cuisine) {
    where.cuisine = { contains: query.cuisine, mode: "insensitive" };
  }
  if (query.minRating !== undefined) {
    where.rating = { gte: query.minRating };
  }
  if (query.maxPriceBand !== undefined) {
    where.priceBand = { lte: query.maxPriceBand };
  }
  if (query.openOnly) {
    where.isOpen = true;
  }

  const restaurants = await prisma.restaurant.findMany({
    where,
    include: { dishes: true },
    orderBy: [{ isOpen: "desc" }, { rating: "desc" }],
  });

  const effectiveDiet: Diet = query.diet ?? (user?.diet as Diet) ?? "nonveg";
  const mergedAllergens = normalizeAllergens([
    ...(user?.allergens ?? []),
    ...parseAllergenParam(query.excludeAllergens),
  ]);
  const safetyProfile = { diet: effectiveDiet, allergens: mergedAllergens };
  const qLower = query.query?.toLowerCase().trim() ?? "";

  const results: RestaurantDTO[] = [];

  for (const r of restaurants) {
    const compatibleDishes = r.dishes.filter((d) => {
      const safety = evaluateDishSafety(
        {
          id: d.id,
          name: d.name,
          vegType: d.vegType as VegType,
          jainFriendly: d.jainFriendly,
          allergens: d.allergens,
          allergenInfoKnown: d.allergenInfoKnown,
        },
        safetyProfile
      );
      if (!safety.safe) return false;
      if (query.maxPrice !== undefined && d.price > query.maxPrice) return false;
      return true;
    });

    // When filtering by diet/allergens/maxPrice, require at least 1 compatible dish
    if ((query.diet || mergedAllergens.length > 0 || query.maxPrice !== undefined) && compatibleDishes.length === 0) {
      continue;
    }

    // Text search matches restaurant name, cuisine, city, or any compatible dish name
    if (qLower) {
      const matchesMeta =
        r.name.toLowerCase().includes(qLower) ||
        r.cuisine.toLowerCase().includes(qLower) ||
        r.city.toLowerCase().includes(qLower);
      const matchesDish = compatibleDishes.some((d) => d.name.toLowerCase().includes(qLower));
      if (!matchesMeta && !matchesDish) continue;
    }

    const dishPool = compatibleDishes.length > 0 ? compatibleDishes : r.dishes;
    const avgPrep =
      dishPool.length > 0
        ? dishPool.reduce((sum, d) => sum + d.prepMinutes, 0) / dishPool.length
        : 20;
    const avgPrice =
      dishPool.length > 0
        ? Math.round(dishPool.reduce((sum, d) => sum + d.price, 0) / dishPool.length)
        : 0;
    const minPrice = dishPool.length > 0 ? Math.min(...dishPool.map((d) => d.price)) : 0;

    const eta = calculateEta({
      prepMinutes: avgPrep,
      restaurantLat: r.lat,
      restaurantLng: r.lng,
      userLat: user?.lat ?? null,
      userLng: user?.lng ?? null,
      city: r.city,
      avgSpeedKmh: env.AVG_TRAVEL_SPEED_KMH,
    });

    if (query.maxEtaMinutes !== undefined && eta.totalMinutes > query.maxEtaMinutes) {
      continue;
    }

    results.push(
      toRestaurantDTO(r, {
        eta,
        compatibleDishCount: compatibleDishes.length,
        avgDishPrice: avgPrice,
        minDishPrice: minPrice,
      })
    );
  }

  // Sort: open first, then rating desc, then ETA asc
  results.sort((a, b) => {
    if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;
    if (b.rating !== a.rating) return b.rating - a.rating;
    return (a.eta?.totalMinutes ?? 99) - (b.eta?.totalMinutes ?? 99);
  });

  return {
    total: results.length,
    restaurants: results.slice(0, query.limit),
  };
}

export async function getRestaurantById(
  restaurantId: string,
  user?: User | null
): Promise<RestaurantDTO> {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
    include: { dishes: true },
  });
  if (!restaurant) {
    throw Errors.notFound("RESTAURANT_NOT_FOUND", `Restaurant "${restaurantId}" was not found.`);
  }

  const safetyProfile = user
    ? { diet: user.diet as Diet, allergens: user.allergens }
    : undefined;

  const compatible = safetyProfile
    ? restaurant.dishes.filter(
        (d) =>
          evaluateDishSafety(
            {
              id: d.id,
              name: d.name,
              vegType: d.vegType as VegType,
              jainFriendly: d.jainFriendly,
              allergens: d.allergens,
              allergenInfoKnown: d.allergenInfoKnown,
            },
            safetyProfile
          ).safe
      )
    : restaurant.dishes;

  const avgPrep =
    restaurant.dishes.length > 0
      ? restaurant.dishes.reduce((sum, d) => sum + d.prepMinutes, 0) / restaurant.dishes.length
      : 20;

  const eta = calculateEta({
    prepMinutes: avgPrep,
    restaurantLat: restaurant.lat,
    restaurantLng: restaurant.lng,
    userLat: user?.lat ?? null,
    userLng: user?.lng ?? null,
    city: restaurant.city,
    avgSpeedKmh: env.AVG_TRAVEL_SPEED_KMH,
  });

  return toRestaurantDTO(restaurant, {
    eta,
    compatibleDishCount: compatible.length,
    avgDishPrice:
      restaurant.dishes.length > 0
        ? Math.round(
            restaurant.dishes.reduce((sum, d) => sum + d.price, 0) / restaurant.dishes.length
          )
        : 0,
    minDishPrice:
      restaurant.dishes.length > 0 ? Math.min(...restaurant.dishes.map((d) => d.price)) : 0,
  });
}

export async function getRestaurantMenu(
  restaurantId: string,
  query: z.infer<typeof MenuQuerySchema>,
  user?: User | null
): Promise<{ restaurant: RestaurantDTO; dishes: DishDTO[]; filteredOutUnsafe: number }> {
  const restaurant = await prisma.restaurant.findUnique({
    where: { id: restaurantId },
  });
  if (!restaurant) {
    throw Errors.notFound("RESTAURANT_NOT_FOUND", `Restaurant "${restaurantId}" was not found.`);
  }

  const rawDishes = await prisma.dish.findMany({
    where: { restaurantId },
    orderBy: [{ rating: "desc" }, { price: "asc" }],
  });

  const extraAllergens = parseAllergenParam(query.excludeAllergens);
  const mergedAllergens = normalizeAllergens([
    ...(user?.allergens ?? []),
    ...extraAllergens,
  ]);
  const safetyProfile = user
    ? { diet: user.diet as Diet, allergens: mergedAllergens }
    : extraAllergens.length > 0
      ? { diet: "nonveg" as Diet, allergens: mergedAllergens }
      : undefined;

  const qLower = query.query?.toLowerCase().trim() ?? "";
  let filteredOutUnsafe = 0;

  const dishes: DishDTO[] = [];
  for (const d of rawDishes) {
    if (query.vegType && d.vegType !== query.vegType) continue;
    if (query.jainOnly && (!d.jainFriendly || d.vegType !== "veg")) continue;
    if (query.minSpice !== undefined && d.spiceLevel < query.minSpice) continue;
    if (query.maxSpice !== undefined && d.spiceLevel > query.maxSpice) continue;
    if (query.maxPrice !== undefined && d.price > query.maxPrice) continue;
    if (qLower && !d.name.toLowerCase().includes(qLower)) continue;

    const dto = toDishDTO(d, safetyProfile);
    if (query.safeOnly && dto.isSafeForUser === false) {
      filteredOutUnsafe++;
      continue;
    }
    dishes.push(dto);
  }

  const avgPrep =
    rawDishes.length > 0
      ? rawDishes.reduce((sum, d) => sum + d.prepMinutes, 0) / rawDishes.length
      : 20;

  const eta = calculateEta({
    prepMinutes: avgPrep,
    restaurantLat: restaurant.lat,
    restaurantLng: restaurant.lng,
    userLat: user?.lat ?? null,
    userLng: user?.lng ?? null,
    city: restaurant.city,
    avgSpeedKmh: env.AVG_TRAVEL_SPEED_KMH,
  });

  return {
    restaurant: toRestaurantDTO(restaurant, {
      eta,
      compatibleDishCount: dishes.filter((d) => d.isSafeForUser !== false).length,
    }),
    dishes,
    filteredOutUnsafe,
  };
}

export async function getDishById(dishId: string, user?: User | null): Promise<{
  dish: DishDTO;
  restaurant: RestaurantDTO;
}> {
  const dish = await prisma.dish.findUnique({
    where: { id: dishId },
    include: { restaurant: true },
  });
  if (!dish) {
    throw Errors.notFound("DISH_NOT_FOUND", `Dish "${dishId}" was not found.`);
  }
  const safetyProfile = user
    ? { diet: user.diet as Diet, allergens: user.allergens }
    : undefined;
  return {
    dish: toDishDTO(dish, safetyProfile),
    restaurant: toRestaurantDTO(dish.restaurant),
  };
}
