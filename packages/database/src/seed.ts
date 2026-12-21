import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { prisma } from "./client.js";
import { normalizeAllergens } from "@twiggy/shared";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DATA_DIR = path.resolve(__dirname, "../../../data/raw");

const RawRestaurantSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  city: z.string().trim().min(1),
  cuisine: z.string().trim().min(1),
  description: z.string().default(""),
  lat: z.number().finite().nullable().optional(),
  lng: z.number().finite().nullable().optional(),
  rating: z.number().finite().min(0).max(5),
  open_hours: z.string().trim().min(1),
  is_open: z.boolean(),
  price_band: z.number().int().min(1).max(4),
});

const RawDishSchema = z.object({
  id: z.string().trim().min(1),
  restaurant_id: z.string().trim().min(1),
  name: z.string().trim().min(1),
  veg_type: z.enum(["veg", "egg", "nonveg"]),
  jain_friendly: z.boolean().default(false),
  spice_level: z.number().int().min(0).max(5).default(0),
  allergens: z.array(z.string()).nullable().optional(),
  price: z.number().finite().positive(),
  prep_minutes: z.number().int().positive(),
  rating: z.number().finite().min(0).max(5),
});

export interface SeedReport {
  restaurantsRead: number;
  restaurantsImported: number;
  restaurantsSkippedInvalid: number;
  restaurantsSkippedDuplicate: number;
  dishesRead: number;
  dishesImported: number;
  dishesSkippedInvalid: number;
  dishesSkippedDuplicate: number;
  dishesSkippedOrphan: number;
}

export async function seedDatabase(dataDir = DEFAULT_DATA_DIR): Promise<SeedReport> {
  const restaurantsPath = path.join(dataDir, "restaurants.json");
  const dishesPath = path.join(dataDir, "dishes.json");

  if (!fs.existsSync(restaurantsPath) || !fs.existsSync(dishesPath)) {
    throw new Error(
      `Dataset files not found in ${dataDir}. Expected restaurants.json and dishes.json.`
    );
  }

  const rawRestaurants = JSON.parse(fs.readFileSync(restaurantsPath, "utf8")) as unknown[];
  const rawDishes = JSON.parse(fs.readFileSync(dishesPath, "utf8")) as unknown[];

  const report: SeedReport = {
    restaurantsRead: rawRestaurants.length,
    restaurantsImported: 0,
    restaurantsSkippedInvalid: 0,
    restaurantsSkippedDuplicate: 0,
    dishesRead: rawDishes.length,
    dishesImported: 0,
    dishesSkippedInvalid: 0,
    dishesSkippedDuplicate: 0,
    dishesSkippedOrphan: 0,
  };

  // Validate & deduplicate restaurants
  const seenRestaurantIds = new Set<string>();
  const validRestaurants: z.infer<typeof RawRestaurantSchema>[] = [];

  for (const raw of rawRestaurants) {
    const parsed = RawRestaurantSchema.safeParse(raw);
    if (!parsed.success) {
      report.restaurantsSkippedInvalid++;
      continue;
    }
    if (seenRestaurantIds.has(parsed.data.id)) {
      report.restaurantsSkippedDuplicate++;
      continue;
    }
    seenRestaurantIds.add(parsed.data.id);
    validRestaurants.push(parsed.data);
  }

  // Upsert restaurants in parallel batches (idempotent, preserves exact IDs R001..R120)
  const R_BATCH = 20;
  for (let i = 0; i < validRestaurants.length; i += R_BATCH) {
    const batch = validRestaurants.slice(i, i + R_BATCH);
    await Promise.all(
      batch.map((r) =>
        prisma.restaurant.upsert({
          where: { id: r.id },
          update: {
            name: r.name,
            city: r.city,
            cuisine: r.cuisine,
            description: r.description,
            lat: r.lat ?? null,
            lng: r.lng ?? null,
            rating: r.rating,
            openHours: r.open_hours,
            isOpen: r.is_open,
            priceBand: r.price_band,
          },
          create: {
            id: r.id,
            name: r.name,
            city: r.city,
            cuisine: r.cuisine,
            description: r.description,
            lat: r.lat ?? null,
            lng: r.lng ?? null,
            rating: r.rating,
            openHours: r.open_hours,
            isOpen: r.is_open,
            priceBand: r.price_band,
          },
        })
      )
    );
    report.restaurantsImported += batch.length;
  }

  // Validate, check FK, and deduplicate dishes
  const seenDishIds = new Set<string>();
  const validDishes: Array<{
    id: string;
    restaurantId: string;
    name: string;
    vegType: string;
    jainFriendly: boolean;
    spiceLevel: number;
    allergens: string[];
    allergenInfoKnown: boolean;
    price: number;
    prepMinutes: number;
    rating: number;
  }> = [];

  for (const raw of rawDishes) {
    const parsed = RawDishSchema.safeParse(raw);
    if (!parsed.success) {
      report.dishesSkippedInvalid++;
      continue;
    }
    if (seenDishIds.has(parsed.data.id)) {
      report.dishesSkippedDuplicate++;
      continue;
    }
    if (!seenRestaurantIds.has(parsed.data.restaurant_id)) {
      report.dishesSkippedOrphan++;
      continue;
    }
    seenDishIds.add(parsed.data.id);
    const allergenInfoKnown = Array.isArray(parsed.data.allergens);
    validDishes.push({
      id: parsed.data.id,
      restaurantId: parsed.data.restaurant_id,
      name: parsed.data.name,
      vegType: parsed.data.veg_type,
      jainFriendly: parsed.data.jain_friendly,
      spiceLevel: parsed.data.spice_level,
      allergens: allergenInfoKnown ? normalizeAllergens(parsed.data.allergens) : [],
      allergenInfoKnown,
      price: parsed.data.price,
      prepMinutes: parsed.data.prep_minutes,
      rating: parsed.data.rating,
    });
  }

  // Upsert dishes in batches (idempotent, preserves exact IDs D0001..D3000)
  const D_BATCH = 50;
  for (let i = 0; i < validDishes.length; i += D_BATCH) {
    const batch = validDishes.slice(i, i + D_BATCH);
    await Promise.all(
      batch.map((d) =>
        prisma.dish.upsert({
          where: { id: d.id },
          update: {
            restaurantId: d.restaurantId,
            name: d.name,
            vegType: d.vegType,
            jainFriendly: d.jainFriendly,
            spiceLevel: d.spiceLevel,
            allergens: d.allergens,
            allergenInfoKnown: d.allergenInfoKnown,
            price: d.price,
            prepMinutes: d.prepMinutes,
            rating: d.rating,
          },
          create: d,
        })
      )
    );
    report.dishesImported += batch.length;
  }

  return report;
}

// Allow direct execution via `npm run db:seed`
const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  console.log("Seeding Twiggy Genie MongoDB database from:", DEFAULT_DATA_DIR);
  seedDatabase()
    .then(async (report) => {
      const [dbRestaurants, dbDishes] = await Promise.all([
        prisma.restaurant.count(),
        prisma.dish.count(),
      ]);
      console.log("Seed report:", JSON.stringify(report, null, 2));
      console.log("Verified DB totals:", { restaurants: dbRestaurants, dishes: dbDishes });
    })
    .catch((err) => {
      console.error("Seed failed:", err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}
