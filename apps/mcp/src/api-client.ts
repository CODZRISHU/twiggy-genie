import { env } from "./env.js";

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export class CommerceApiClient {
  private readonly baseUrl: string;
  private readonly bearerToken: string;

  constructor(bearerToken: string, baseUrl = env.API_BASE_URL) {
    this.bearerToken = bearerToken;
    this.baseUrl = baseUrl.replace(/\/+$/, "");
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const headers: Record<string, string> = {
      Authorization: `Bearer ${this.bearerToken}`,
      Accept: "application/json",
    };
    if (body !== undefined) {
      headers["Content-Type"] = "application/json";
    }

    const res = await fetch(url, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });

    const text = await res.text();
    let json: unknown = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = { message: text };
      }
    }

    if (!res.ok) {
      const errObj = (json as { error?: { code?: string; message?: string; details?: unknown } })?.error;
      throw new ApiClientError(
        res.status,
        errObj?.code ?? `HTTP_${res.status}`,
        errObj?.message ?? `Commerce API request failed with HTTP ${res.status}`,
        errObj?.details
      );
    }

    return json as T;
  }

  searchRestaurants(params: Record<string, unknown>) {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null || v === "") continue;
      if (Array.isArray(v)) {
        if (v.length > 0) sp.set(k, v.join(","));
      } else {
        sp.set(k, String(v));
      }
    }
    const qs = sp.toString();
    return this.request<{ restaurants: unknown[]; total: number }>(
      "GET",
      `/api/restaurants${qs ? `?${qs}` : ""}`
    );
  }

  getMenu(restaurantId: string, params: Record<string, unknown>) {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null || v === "") continue;
      if (Array.isArray(v)) {
        if (v.length > 0) sp.set(k, v.join(","));
      } else {
        sp.set(k, String(v));
      }
    }
    const qs = sp.toString();
    return this.request<{ restaurant: unknown; dishes: unknown[]; filteredOutUnsafe: number }>(
      "GET",
      `/api/restaurants/${encodeURIComponent(restaurantId)}/menu${qs ? `?${qs}` : ""}`
    );
  }

  addToCart(input: { dishId: string; quantity: number; replaceCart?: boolean }) {
    return this.request<{ cart: unknown }>("POST", "/api/cart/items", input);
  }

  viewCart() {
    return this.request<{ cart: unknown }>("GET", "/api/cart");
  }

  previewOrder(input: { deliveryAddress?: string; confirmHighValue?: boolean }) {
    return this.request<{ preview: unknown }>("POST", "/api/orders/preview", input);
  }

  placeOrder(input: { confirmationId: string; confirmHighValue?: boolean }) {
    return this.request<{ order: unknown }>("POST", "/api/orders/place", input);
  }

  trackOrder(orderId: string) {
    return this.request<{ order: unknown }>("GET", `/api/orders/${encodeURIComponent(orderId)}`);
  }

  cancelOrder(orderId: string, reason?: string) {
    return this.request<{ order: unknown }>(
      "POST",
      `/api/orders/${encodeURIComponent(orderId)}/cancel`,
      { reason }
    );
  }
}
