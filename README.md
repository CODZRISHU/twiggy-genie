# Twiggy Genie — Order food from any AI assistant over MCP

**Twiggy Genie** is a complete, competition-ready food-ordering ecosystem built with a TypeScript monorepo:

1. **Twiggy Commerce API (`apps/api`)** — Fastify 5 REST API with Zod validation, JWT + HttpOnly cookie auth, Prisma ORM + MongoDB, strict backend safety guardrails, atomic order confirmation tokens, and a multi-turn Genie AI Agent.
2. **Authenticated Remote MCP Server (`apps/mcp`)** — Official `@modelcontextprotocol/sdk` Streamable HTTP server (`/mcp`) secured by Bearer JWT authentication exposing 8 strongly typed tools.
3. **Twiggy Genie Web App (`apps/web`)** — React 19 + Vite + TypeScript + Tailwind CSS v4 AI-first food ordering interface (no Next.js).

---

## Architecture

```text
[React 19 Web App (Vercel)] ──HttpOnly Cookie──┐
                                               ▼
[Claude / Cursor / MCP Inspector] ──Bearer──► [MCP Server /mcp (Render/Railway)]
                                               │
                                    Forwards Bearer JWT
                                               ▼
                              [Twiggy Commerce API (Render/Railway)]
                              ├── Auth & /api/eval/token
                              ├── Dietary / Allergen / Budget / Availability Guards
                              ├── Atomic Single-Use Order Confirmations
                              ├── Genie AI Agent (Gemini / OpenAI-compatible / Fallback)
                              └── Order Lifecycle Simulator Worker
                                               │
                                               ▼
                              [MongoDB Atlas / Local Replica Set via Prisma 6]
```

## Database Choice: MongoDB + Prisma ORM + Vercel

- **MongoDB Atlas (Free M0 tier)** integrates directly with Vercel, Render, and Railway using a single `DATABASE_URL` connection string, and runs as a **replica set out of the box** (full multi-document transactions supported!).
- Our confirmation consumption uses **transactions on replica sets** AND automatically falls back to an **atomic conditional `updateMany` claim** when running against a standalone local `mongod`.
- **Recommended Deployment Split:**
  - **Frontend (`apps/web`)**: **Vercel** (zero-config Vite static deploy via `apps/web/vercel.json`)
  - **Commerce API (`apps/api`)**: **Render / Railway** (supports persistent background order-simulator worker)
  - **MCP Server (`apps/mcp`)**: **Render / Railway** (supports long-running Streamable HTTP connections)
  - **Database**: **MongoDB Atlas**

---

## Monorepo Structure

```text
twiggy-genie/
  apps/
    web/         # React 19 + Vite + Tailwind v4 frontend
    api/         # Fastify 5 Commerce API + Genie AI Agent
    mcp/         # Streamable HTTP MCP server (/mcp)
  packages/
    database/    # Prisma 6 MongoDB schema, client & idempotent seed
    shared/      # Shared Zod schemas, types, safety rules, ETA & pricing
  data/
    raw/         # Original competition datasets (120 restaurants, 3000 dishes, 40 intents)
  scripts/
    validate-data.ts
    eval/run-eval.ts
  tests/         # Vitest unit, integration, security & MCP tests
  docs/          # MCP client configs & competition walkthrough
  docker-compose.yml
  render.yaml
  .env.example
```

---

## Quick Start (Local)

### Prerequisites
- Node.js `>= 20`
- npm `>= 10`
- MongoDB 7 (local or MongoDB Atlas) or Docker

### 1. Configure Environment
```bash
cp .env.example .env
```
Set `DATABASE_URL`, `JWT_SECRET`, `COOKIE_SECRET`, and optionally `GEMINI_API_KEY` or `OPENAI_API_KEY`.

### 2. Install & Generate Prisma Client
```bash
npm install
npm run db:generate
```

### 3. Push Schema & Seed Competition Dataset
```bash
npm run data:validate
npm run db:push
npm run db:seed
```
Original IDs (`R001`–`R120`, `D0001`–`D3000`) are preserved identically.

### 4. Build & Run All Services
```bash
# Terminal 1: Commerce API (port 3001)
npm run dev:api

# Terminal 2: MCP Server (port 3002)
npm run dev:mcp

# Terminal 3: React Web App (port 5173)
npm run dev:web
```

Or run the entire stack (including MongoDB 7 replica set!) with Docker Compose:
```bash
docker compose up --build
```

---

## REST API Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/health` | Public | Liveness probe |
| `GET` | `/ready` | Public | Readiness probe with DB counts |
| `POST` | `/api/eval/token` | Public | Creates fresh eval user & returns `{ token }` |
| `POST` | `/api/auth/signup` | Public | Signup (sets HttpOnly cookie) |
| `POST` | `/api/auth/login` | Public | Login (sets HttpOnly cookie) |
| `POST` | `/api/auth/logout` | Public | Clears session cookie |
| `GET/PATCH` | `/api/profile` | Auth | Read/update dietary, allergen, budget, address |
| `GET` | `/api/restaurants` | Optional | Search & filter restaurants with ETA |
| `GET` | `/api/restaurants/:id` | Optional | Restaurant details |
| `GET` | `/api/restaurants/:id/menu` | Optional | Menu with veg/jain/spice/allergen/price filters |
| `GET` | `/api/dishes/:id` | Optional | Dish details |
| `GET/POST/DELETE` | `/api/cart` | Auth | View / create / clear cart |
| `POST` | `/api/cart/items` | Auth | Add dish (safety & availability enforced) |
| `PATCH/DELETE` | `/api/cart/items/:itemId` | Auth | Update quantity / remove item |
| `POST` | `/api/orders/preview` | Auth | Validates cart & generates single-use `confirmationId` |
| `POST` | `/api/orders/place` | Auth | Atomically consumes confirmation & creates order |
| `GET` | `/api/orders` | Auth | Order history |
| `GET` | `/api/orders/:id` | Auth | Track order status & timeline |
| `POST` | `/api/orders/:id/cancel` | Auth | Cancel `PLACED` or `ACCEPTED` order |
| `POST` | `/api/chat` | Auth | Multi-turn Genie AI ordering agent |

---

## MCP Tools (Streamable HTTP at `/mcp`)

1. `search_restaurants`
2. `get_menu`
3. `add_to_cart`
4. `view_cart`
5. `preview_order`
6. `place_order`
7. `track_order`
8. `cancel_order`

See [docs/MCP_CLIENTS.md](docs/MCP_CLIENTS.md) for Claude Desktop, Cursor, and MCP Inspector configurations.

---

## Testing & Evaluation

```bash
# Run all unit, integration, security & MCP tests
npm test

# Run full 40-intent evaluation suite (generates JSON + Markdown reports)
npm run eval
```

---

## Documentation
- [ARCHITECTURE.md](ARCHITECTURE.md) — System design, data model, confirmation flow
- [SECURITY.md](SECURITY.md) — Threat model, guardrails, prompt injection defense
- [CONTRIBUTING.md](CONTRIBUTING.md) — Dev workflow & conventions
- [docs/MCP_CLIENTS.md](docs/MCP_CLIENTS.md) — Client setup guide
- [docs/WALKTHROUGH.md](docs/WALKTHROUGH.md) — Competition technical walkthrough
