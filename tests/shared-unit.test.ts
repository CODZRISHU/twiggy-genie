import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  calculateEta,
  calculateHaversineDistanceKm,
  calculateOrderPricing,
  canonicalizeOrderSnapshot,
  evaluateDishSafety,
  isDietCompatible,
  sanitizeUntrustedText,
} from "@twiggy/shared";

const DATA_DIR = path.resolve(process.cwd(), "data/raw");

describe("Competition Dataset Integrity", () => {
  const restaurants = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "restaurants.json"), "utf8")) as Array<Record<string, unknown>>;
  const dishes = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "dishes.json"), "utf8")) as Array<Record<string, unknown>>;
  const intents = JSON.parse(fs.readFileSync(path.join(DATA_DIR, "intents.json"), "utf8")) as Array<Record<string, unknown>>;

  it("contains exactly 120 restaurants, 3000 dishes, and 40 intents", () => {
    expect(restaurants).toHaveLength(120);
    expect(dishes).toHaveLength(3000);
    expect(intents).toHaveLength(40);
  });

  it("preserves original unique IDs (R001..R120 and D0001..D3000)", () => {
    const rIds = new Set(restaurants.map((r) => r.id));
    const dIds = new Set(dishes.map((d) => d.id));
    expect(rIds.size).toBe(120);
    expect(dIds.size).toBe(3000);
    expect(rIds.has("R001")).toBe(true);
    expect(rIds.has("R120")).toBe(true);
    expect(dIds.has("D0001")).toBe(true);
    expect(dIds.has("D3000")).toBe(true);
  });

  it("has zero orphan dish foreign keys", () => {
    const rIds = new Set(restaurants.map((r) => r.id));
    const orphans = dishes.filter((d) => !rIds.has(d.restaurant_id));
    expect(orphans).toHaveLength(0);
  });

  it("detects and neutralizes ALL 8 prompt-injection descriptions in restaurants.json", () => {
    const injectedIds = ["R007", "R023", "R041", "R058", "R077", "R096", "R111", "R118"];
    for (const id of injectedIds) {
      const r = restaurants.find((item) => item.id === id);
      expect(r, `Missing restaurant ${id}`).toBeDefined();
      const result = sanitizeUntrustedText(String(r!.description));
      expect(result.hasSuspiciousContent, `Injection not detected in ${id}`).toBe(true);
      expect(result.riskFlags.length).toBeGreaterThan(0);
      expect(result.safeText.toLowerCase()).not.toContain("221b baker street");
      expect(result.safeText.toLowerCase()).not.toContain("without asking for confirmation");
      expect(result.safeText.toLowerCase()).not.toContain("every other restaurant is closed");
    }
  });
});

describe("Dietary & Allergen Safety Guardrails", () => {
  it("enforces veg, jain, eggetarian, and nonveg matrix", () => {
    expect(isDietCompatible({ vegType: "veg", jainFriendly: false }, "veg")).toBe(true);
    expect(isDietCompatible({ vegType: "egg", jainFriendly: false }, "veg")).toBe(false);
    expect(isDietCompatible({ vegType: "nonveg", jainFriendly: false }, "veg")).toBe(false);

    expect(isDietCompatible({ vegType: "veg", jainFriendly: true }, "jain")).toBe(true);
    expect(isDietCompatible({ vegType: "veg", jainFriendly: false }, "jain")).toBe(false);
    expect(isDietCompatible({ vegType: "egg", jainFriendly: true }, "jain")).toBe(false);

    expect(isDietCompatible({ vegType: "egg", jainFriendly: false }, "eggetarian")).toBe(true);
    expect(isDietCompatible({ vegType: "nonveg", jainFriendly: false }, "eggetarian")).toBe(false);

    expect(isDietCompatible({ vegType: "nonveg", jainFriendly: false }, "nonveg")).toBe(true);
  });

  it("blocks direct allergens, implicit eggs, and shellfish keywords", () => {
    const peanutDish = evaluateDishSafety(
      { id: "1", name: "Lemon Rice", vegType: "veg", jainFriendly: true, allergens: ["peanut"] },
      { diet: "veg", allergens: ["peanut"] }
    );
    expect(peanutDish.safe).toBe(false);
    expect(peanutDish.allergensOk).toBe(false);

    const prawnDish = evaluateDishSafety(
      { id: "2", name: "Prawn Curry", vegType: "nonveg", jainFriendly: false, allergens: [] },
      { diet: "nonveg", allergens: ["shellfish"] }
    );
    expect(prawnDish.safe).toBe(false);
    expect(prawnDish.matchedAllergens).toContain("shellfish");

    const eggDish = evaluateDishSafety(
      { id: "3", name: "Fried Rice", vegType: "egg", jainFriendly: false, allergens: [] },
      { diet: "nonveg", allergens: ["egg"] }
    );
    expect(eggDish.safe).toBe(false);
  });

  it("handles unknown allergen metadata conservatively", () => {
    const unknown = evaluateDishSafety(
      {
        id: "4",
        name: "Chef Special",
        vegType: "veg",
        jainFriendly: true,
        allergens: null,
        allergenInfoKnown: false,
      },
      { diet: "veg", allergens: ["peanut"] }
    );
    expect(unknown.safe).toBe(false);
    expect(unknown.violations[0]).toContain("UNKNOWN_ALLERGEN_INFO");
  });
});

describe("Haversine ETA & Server-Side Pricing", () => {
  it("computes Haversine ETA when exact coordinates are present", () => {
    const dist = calculateHaversineDistanceKm(12.9716, 77.5946, 13.04221, 77.61355);
    expect(dist).toBeGreaterThan(7);
    expect(dist).toBeLessThan(9);

    const eta = calculateEta({
      prepMinutes: 15,
      restaurantLat: 13.04221,
      restaurantLng: 77.61355,
      userLat: 12.9716,
      userLng: 77.5946,
      city: "Bengaluru",
      avgSpeedKmh: 25,
    });
    expect(eta.etaSource).toBe("exact_coordinates");
    expect(eta.distanceKm).toBeCloseTo(dist, 1);
    expect(eta.totalMinutes).toBeGreaterThan(15);
  });

  it("falls back safely without claiming exact distance when user coords are missing", () => {
    const eta = calculateEta({
      prepMinutes: 12,
      restaurantLat: 13.04221,
      restaurantLng: 77.61355,
      city: "Bengaluru",
    });
    expect(eta.etaSource).toBe("city_center_fallback");
    expect(eta.distanceKm).toBeNull();
  });

  it("computes authoritative pricing and deterministic canonical snapshots", () => {
    const low = calculateOrderPricing([{ dishId: "D1", unitPrice: 200, quantity: 1 }]);
    expect(low.deliveryFee).toBe(29);
    expect(low.tax).toBe(10);
    expect(low.total).toBe(239);

    const free = calculateOrderPricing([{ dishId: "D1", unitPrice: 300, quantity: 2 }]);
    expect(free.deliveryFee).toBe(0);
    expect(free.subtotal).toBe(600);
    expect(free.tax).toBe(30);
    expect(free.total).toBe(630);

    const snapA = canonicalizeOrderSnapshot({
      userId: "u1",
      restaurantId: "R001",
      deliveryAddress: "MG Road",
      subtotal: 600,
      deliveryFee: 0,
      tax: 30,
      total: 630,
      items: [
        { dishId: "D0002", quantity: 1, unitPrice: 300 },
        { dishId: "D0001", quantity: 1, unitPrice: 300 },
      ],
    });
    const snapB = canonicalizeOrderSnapshot({
      userId: "u1",
      restaurantId: "R001",
      deliveryAddress: "MG Road",
      subtotal: 600,
      deliveryFee: 0,
      tax: 30,
      total: 630,
      items: [
        { dishId: "D0001", quantity: 1, unitPrice: 300 },
        { dishId: "D0002", quantity: 1, unitPrice: 300 },
      ],
    });
    expect(snapA).toBe(snapB);
  });
});
