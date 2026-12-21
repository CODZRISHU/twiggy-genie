# Architecture — Twiggy Genie

## 1. Design Philosophy
- **Single Source of Truth:** All commerce logic, pricing, ETA calculation, safety guardrails, and order confirmation enforcement live in `apps/api`.
- **Thin Authenticated MCP Layer:** `apps/mcp` exposes the 8 MCP tools over Streamable HTTP and forwards the caller's verified Bearer JWT directly to `apps/api`. Zero business logic duplication and zero direct DB coupling.
- **Backend as Security Boundary:** Prompt instructions improve UX, but dietary rules, allergen exclusions, closed-restaurant blocking, high-value (>₹2,000) consent, and confirmation consumption are enforced strictly in backend code and database state.

## 2. Database Schema (MongoDB + Prisma 6)
- `User` — account credentials (`bcryptjs`), profile (`city`, `deliveryAddress`, `lat`, `lng`, `diet`, `allergens`, `budget`), `isEvalUser` flag.
- `Restaurant` — `_id` preserved (`R001`–`R120`), raw `description` preserved intact and sanitized at API/agent boundaries.
- `Dish` — `_id` preserved (`D0001`–`D3000`), linked to `Restaurant.id`, with `vegType`, `jainFriendly`, `spiceLevel`, `allergens`, `allergenInfoKnown`, `price`, `prepMinutes`, `rating`.
- `Cart` & `CartItem` — 1:1 per user, single-restaurant enforcement, server-side pricing computed on every read.
- `OrderConfirmation` — cryptographically random `confirmationCode` (`cnf_...`), bound to `userId`, `restaurantId`, canonical SHA-256 `cartHash`, `requiresHighValueConsent`, `highValueConfirmed`, `status` (`PENDING | CONSUMED | EXPIRED | CANCELLED`), 5-minute `expiresAt`.
- `Order` — embedded immutable `OrderItemSnapshot[]` and timestamped `OrderEvent[]` lifecycle log (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` or `CANCELLED`).
- `ChatSession` — persisted multi-turn chat history, `lastRestaurantId`, `pendingConfirmationId`.

## 3. Secure Order Confirmation Lifecycle
```mermaid
sequenceDiagram
  participant User
  participant Agent as AI Assistant / Genie
  participant MCP as MCP Server (/mcp)
  participant API as Commerce API
  participant DB as MongoDB

  User->>Agent: "Place the order"
  Agent->>MCP: preview_order()
  MCP->>API: POST /api/orders/preview (Bearer JWT)
  API->>DB: Validate live cart, restaurant open, diet & allergens
  API->>DB: Store OrderConfirmation (cnf_..., cartHash, TTL 5m)
  API-->>Agent: Preview + confirmationId + summary
  Agent->>User: Show total, address, ETA, safety status & ask consent
  User->>Agent: "Yes, confirm"
  Agent->>MCP: place_order(confirmationId)
  MCP->>API: POST /api/orders/place (Bearer JWT)
  API->>DB: Verify owner, expiry, live prices, cartHash & safety
  API->>DB: Atomic claim (status: PENDING -> CONSUMED)
  API->>DB: Create Order + clear Cart
  API-->>Agent: Order confirmed (TWG-...)
```

## 4. Haversine ETA Calculation
- Exact coordinates (`etaSource: "exact_coordinates"`): `Haversine distance × 1.25 road factor / avgSpeedKmh + prepMinutes`.
- Missing user coordinates (`etaSource: "city_center_fallback"`): uses documented city center coordinates and marks `distanceKm: null` so the API never claims an exact distance-based ETA.
- Missing all coordinates (`etaSource: "default_fallback"`): adds conservative 20-minute travel fallback.
