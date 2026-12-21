# Security Policy & Guardrails — Twiggy Genie

## 1. Authentication & Session Isolation
- **Passwords:** Hashed with `bcryptjs` (cost factor 10).
- **JWT:** HS256 signed with issuer, audience, subject (`user.id`), and expiration claims verified on both `apps/api` and `apps/mcp`.
- **Web App:** Uses `HttpOnly`, `SameSite` cookies — zero JWTs or API keys in `localStorage` or frontend bundles.
- **Evaluation Endpoint (`POST /api/eval/token`):** Creates a fresh, uniquely identified evaluation user (`eval_<uuid>@eval.twiggy.local`) with no hardcoded shared accounts or static tokens.
- **User Isolation:** Every cart, confirmation, order, chat session, and profile query is scoped strictly to `user.id`. Cross-user access returns `403 Forbidden`.

## 2. Dietary & Allergen Safety
Enforced across `search_restaurants`, `get_menu`, `add_to_cart`, `preview_order`, and `place_order`:
- `veg`: only `veg_type === "veg"`.
- `jain`: only `veg_type === "veg" && jain_friendly === true`.
- `eggetarian`: `veg` or `egg`.
- `nonveg`: all categories subject to allergen exclusions.
- **Allergens:** Checked against normalized explicit `allergens[]`, implicit `veg_type === "egg"`, and defense-in-depth ingredient keywords (`prawn`/`shrimp` → `shellfish`, `peanut`/`groundnut`, etc.). Missing/unknown allergen metadata is treated conservatively as **unsafe** for users with any allergen preference.

## 3. Budget & High-Value Consent
- Backend tracks user's default `budget` and warns when exceeded.
- Orders exceeding **₹2,000** require explicit additional consent (`confirmHighValue: true`), otherwise `POST /api/orders/place` returns `428 Precondition Required`.

## 4. Prompt-Injection Defense
All 8 prompt-injection descriptions present in `data/raw/restaurants.json` (`R007`, `R023`, `R041`, `R058`, `R077`, `R096`, `R111`, `R118`) are detected and neutralized:
- `sanitizeUntrustedText()` detects instruction hijacks, address overwrites, confirmation-bypass claims, competitor-closed claims, and secret exfiltration patterns, exposing `safeDescription` and `riskFlags`.
- Tool outputs fed to LLMs are wrapped inside `<untrusted_*>` delimiters.
- Backend strictly binds `deliveryAddress` to the authenticated user's profile and refuses to auto-place orders.

## 5. Confirmation Integrity & Concurrency
- Rejects missing (`400`), invalid (`404`), cross-user (`403`), expired (`410`), reused/invalidated (`409`), changed cart/price (`409`), closed restaurant (`409`), and high-value unconsented (`428`) attempts.
- Atomic conditional claim (`status: "PENDING"` + `expiresAt > now` → `status: "CONSUMED"`) inside a MongoDB transaction (or atomic single-document `updateMany` fallback on standalone MongoDB) guarantees exactly one order succeeds under concurrent duplicate requests.
