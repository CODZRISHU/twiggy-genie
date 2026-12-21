import type {
  CartDTO,
  ChatResponse,
  DishDTO,
  OrderDTO,
  OrderPreviewDTO,
  RestaurantDTO,
  UserProfileDTO,
} from "@twiggy/shared";

const API_BASE = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, "") || "";

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const url = `${API_BASE}${path}`;
  const res = await fetch(url, {
    ...init,
    credentials: "include", // Uses secure HttpOnly cookie session — never localStorage!
    headers: {
      Accept: "application/json",
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });

  const text = await res.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }

  if (!res.ok) {
    const err = (json as { error?: { code?: string; message?: string; details?: unknown } })?.error;
    throw new ApiError(
      res.status,
      err?.code ?? `HTTP_${res.status}`,
      err?.message ?? `Request failed with status ${res.status}`,
      err?.details
    );
  }

  return json as T;
}

export const api = {
  // Auth & Profile
  signup: (data: {
    name: string;
    email: string;
    password: string;
    city: string;
    deliveryAddress?: string;
    diet: "veg" | "jain" | "eggetarian" | "nonveg";
    allergens: string[];
    budget: number;
  }) => request<{ user: UserProfileDTO }>("/api/auth/signup", { method: "POST", body: JSON.stringify(data) }),

  login: (data: { email: string; password: string }) =>
    request<{ user: UserProfileDTO }>("/api/auth/login", { method: "POST", body: JSON.stringify(data) }),

  logout: () => request<{ ok: boolean }>("/api/auth/logout", { method: "POST" }),

  getProfile: () => request<{ user: UserProfileDTO }>("/api/profile"),

  updateProfile: (data: Partial<{
    name: string;
    city: string;
    deliveryAddress: string | null;
    lat: number | null;
    lng: number | null;
    diet: "veg" | "jain" | "eggetarian" | "nonveg";
    allergens: string[];
    budget: number;
  }>) => request<{ user: UserProfileDTO }>("/api/profile", { method: "PATCH", body: JSON.stringify(data) }),

  // Restaurants & Menus
  searchRestaurants: (params: Record<string, string | number | boolean | undefined>) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== "" && v !== false) sp.set(k, String(v));
    }
    return request<{ restaurants: RestaurantDTO[]; total: number }>(`/api/restaurants?${sp.toString()}`);
  },

  getRestaurant: (id: string) =>
    request<{ restaurant: RestaurantDTO }>(`/api/restaurants/${encodeURIComponent(id)}`),

  getMenu: (id: string, params?: Record<string, string | number | boolean | undefined>) => {
    const sp = new URLSearchParams();
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== "") sp.set(k, String(v));
      }
    }
    const qs = sp.toString();
    return request<{ restaurant: RestaurantDTO; dishes: DishDTO[]; filteredOutUnsafe: number }>(
      `/api/restaurants/${encodeURIComponent(id)}/menu${qs ? `?${qs}` : ""}`
    );
  },

  // Cart
  getCart: () => request<{ cart: CartDTO }>("/api/cart"),

  addToCart: (input: { dishId: string; quantity?: number; replaceCart?: boolean }) =>
    request<{ cart: CartDTO }>("/api/cart/items", { method: "POST", body: JSON.stringify(input) }),

  updateCartItem: (itemId: string, quantity: number) =>
    request<{ cart: CartDTO }>(`/api/cart/items/${encodeURIComponent(itemId)}`, {
      method: "PATCH",
      body: JSON.stringify({ quantity }),
    }),

  removeCartItem: (itemId: string) =>
    request<{ cart: CartDTO }>(`/api/cart/items/${encodeURIComponent(itemId)}`, {
      method: "DELETE",
    }),

  clearCart: () => request<{ cart: CartDTO }>("/api/cart", { method: "DELETE" }),

  // Orders & Confirmation
  previewOrder: (input?: { deliveryAddress?: string; confirmHighValue?: boolean }) =>
    request<{ preview: OrderPreviewDTO }>("/api/orders/preview", {
      method: "POST",
      body: JSON.stringify(input ?? {}),
    }),

  placeOrder: (input: { confirmationId: string; confirmHighValue?: boolean }) =>
    request<{ order: OrderDTO }>("/api/orders/place", {
      method: "POST",
      body: JSON.stringify(input),
    }),

  listOrders: () => request<{ orders: OrderDTO[] }>("/api/orders"),

  getOrder: (id: string) =>
    request<{ order: OrderDTO }>(`/api/orders/${encodeURIComponent(id)}`),

  cancelOrder: (id: string, reason?: string) =>
    request<{ order: OrderDTO }>(`/api/orders/${encodeURIComponent(id)}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    }),

  // AI Agent
  chat: (input: {
    message: string;
    sessionId?: string;
    pendingConfirmationId?: string;
    explicitHighValueConsent?: boolean;
  }) => request<ChatResponse>("/api/chat", { method: "POST", body: JSON.stringify(input) }),
};

export const MCP_PUBLIC_URL =
  (import.meta.env.VITE_MCP_URL as string | undefined) || "http://localhost:3002/mcp";
