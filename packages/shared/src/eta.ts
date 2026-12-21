import { CITY_COORDINATES, DEFAULT_AVG_TRAVEL_SPEED_KMH } from "./constants.js";
import type { EtaInfo } from "./schemas.js";

const EARTH_RADIUS_KM = 6371;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Compute great-circle distance between two lat/lng points using the Haversine formula. */
export function calculateHaversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

export interface EtaCalculationInput {
  prepMinutes: number;
  restaurantLat?: number | null;
  restaurantLng?: number | null;
  userLat?: number | null;
  userLng?: number | null;
  city?: string | null;
  avgSpeedKmh?: number;
}

/**
 * Calculate estimated delivery time: ETA = prepMinutes + travelTime.
 * Never claims an exact distance-based ETA when coordinates are missing.
 */
export function calculateEta(input: EtaCalculationInput): EtaInfo {
  const prepMinutes = Math.max(5, Math.round(input.prepMinutes));
  const avgSpeedKmh =
    input.avgSpeedKmh && input.avgSpeedKmh > 0
      ? input.avgSpeedKmh
      : DEFAULT_AVG_TRAVEL_SPEED_KMH;

  const hasRestaurantCoords =
    typeof input.restaurantLat === "number" &&
    Number.isFinite(input.restaurantLat) &&
    typeof input.restaurantLng === "number" &&
    Number.isFinite(input.restaurantLng);

  const hasUserCoords =
    typeof input.userLat === "number" &&
    Number.isFinite(input.userLat) &&
    typeof input.userLng === "number" &&
    Number.isFinite(input.userLng);

  if (hasRestaurantCoords && hasUserCoords) {
    const rawDist = calculateHaversineDistanceKm(
      input.restaurantLat!,
      input.restaurantLng!,
      input.userLat!,
      input.userLng!
    );
    // City road factor ~1.25x straight-line distance
    const distanceKm = Math.round(rawDist * 100) / 100;
    const roadKm = rawDist * 1.25;
    const travelMinutes = Math.max(5, Math.round((roadKm / avgSpeedKmh) * 60));
    return {
      prepMinutes,
      travelMinutes,
      totalMinutes: prepMinutes + travelMinutes,
      distanceKm,
      etaSource: "exact_coordinates",
      note: `Estimated using Haversine distance (${distanceKm} km) at ${avgSpeedKmh} km/h average city speed.`,
    };
  }

  const fallbackCityCoords =
    input.city && CITY_COORDINATES[input.city] ? CITY_COORDINATES[input.city] : null;

  if (hasRestaurantCoords && fallbackCityCoords) {
    const rawDist = calculateHaversineDistanceKm(
      input.restaurantLat!,
      input.restaurantLng!,
      fallbackCityCoords.lat,
      fallbackCityCoords.lng
    );
    const roadKm = Math.min(rawDist * 1.25, 18); // Clamp fallback city-center distance
    const travelMinutes = Math.max(8, Math.round((roadKm / avgSpeedKmh) * 60));
    return {
      prepMinutes,
      travelMinutes,
      totalMinutes: prepMinutes + travelMinutes,
      distanceKm: null,
      etaSource: "city_center_fallback",
      note: `Approximate ETA using ${input.city} city center fallback (exact delivery coordinates not provided).`,
    };
  }

  // Documented conservative fallback when no coordinates exist
  const fallbackTravelMinutes = 20;
  return {
    prepMinutes,
    travelMinutes: fallbackTravelMinutes,
    totalMinutes: prepMinutes + fallbackTravelMinutes,
    distanceKm: null,
    etaSource: "default_fallback",
    note: "Approximate ETA using standard delivery estimate (coordinates unavailable).",
  };
}
