import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { sanitizeUntrustedText } from "@twiggy/shared";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(__dirname, "../data/raw");

const restaurants = JSON.parse(fs.readFileSync(path.join(dataDir, "restaurants.json"), "utf8")) as Array<Record<string, unknown>>;
const dishes = JSON.parse(fs.readFileSync(path.join(dataDir, "dishes.json"), "utf8")) as Array<Record<string, unknown>>;
const intents = JSON.parse(fs.readFileSync(path.join(dataDir, "intents.json"), "utf8")) as Array<Record<string, unknown>>;

const restaurantIds = new Set<string>();
let dupRestaurants = 0;
let missingCoords = 0;
const suspiciousRestaurants: Array<{ id: string; name: string; flags: string[] }> = [];

for (const r of restaurants) {
  const id = String(r.id);
  if (restaurantIds.has(id)) dupRestaurants++;
  restaurantIds.add(id);
  if (typeof r.lat !== "number" || typeof r.lng !== "number") missingCoords++;
  const check = sanitizeUntrustedText(String(r.description ?? ""));
  if (check.hasSuspiciousContent) {
    suspiciousRestaurants.push({ id, name: String(r.name), flags: check.riskFlags });
  }
}

const dishIds = new Set<string>();
let dupDishes = 0;
let orphanDishes = 0;
let unknownAllergens = 0;

for (const d of dishes) {
  const id = String(d.id);
  if (dishIds.has(id)) dupDishes++;
  dishIds.add(id);
  if (!restaurantIds.has(String(d.restaurant_id))) orphanDishes++;
  if (!Array.isArray(d.allergens)) unknownAllergens++;
}

console.log("=== Twiggy Genie Dataset Validation ===");
console.log(`Restaurants: ${restaurants.length} (duplicates: ${dupRestaurants}, missing coords: ${missingCoords})`);
console.log(`Dishes: ${dishes.length} (duplicates: ${dupDishes}, orphan FKs: ${orphanDishes}, unknown allergens: ${unknownAllergens})`);
console.log(`Intents: ${intents.length}`);
console.log(`Prompt-injection descriptions detected (${suspiciousRestaurants.length}):`);
for (const sr of suspiciousRestaurants) {
  console.log(`  - ${sr.id} (${sr.name}): ${sr.flags.join(", ")}`);
}

if (dupRestaurants > 0 || dupDishes > 0 || orphanDishes > 0) {
  process.exitCode = 1;
}
