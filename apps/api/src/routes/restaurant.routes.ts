import type { FastifyInstance } from "fastify";
import { MenuQuerySchema, RestaurantSearchQuerySchema } from "@twiggy/shared";
import { optionalAuth } from "../auth.js";
import {
  getDishById,
  getRestaurantById,
  getRestaurantMenu,
  searchRestaurants,
} from "../services/restaurant.service.js";

export async function restaurantRoutes(app: FastifyInstance): Promise<void> {
  app.get("/api/restaurants", async (request) => {
    const user = await optionalAuth(request);
    const query = RestaurantSearchQuerySchema.parse(request.query);
    return searchRestaurants(query, user);
  });

  app.get("/api/restaurants/:id", async (request) => {
    const user = await optionalAuth(request);
    const { id } = request.params as { id: string };
    const restaurant = await getRestaurantById(id, user);
    return { restaurant };
  });

  app.get("/api/restaurants/:id/menu", async (request) => {
    const user = await optionalAuth(request);
    const { id } = request.params as { id: string };
    const query = MenuQuerySchema.parse(request.query);
    return getRestaurantMenu(id, query, user);
  });

  app.get("/api/dishes/:id", async (request) => {
    const user = await optionalAuth(request);
    const { id } = request.params as { id: string };
    return getDishById(id, user);
  });
}
