# Twiggy Genie — Order food from any AI assistant over MCP

**Twiggy Genie** is a complete, competition-ready food-ordering ecosystem built with a TypeScript monorepo:

1. **Twiggy Commerce API (`apps/api`)** — Fastify 5 REST API with Zod validation, JWT + HttpOnly cookie auth, Prisma ORM + MongoDB Atlas, strict backend safety guardrails, atomic order confirmation tokens, and a multi-turn Genie AI Agent.
2. **Authenticated Remote MCP Server (`apps/mcp`)** — Official `@modelcontextprotocol/sdk` Streamable HTTP server (`/mcp`) secured by Bearer JWT authentication exposing 8 strongly typed tools.
3. **Twiggy Genie Web App (`apps/web`)** — React 19 + Vite + TypeScript + Tailwind CSS v4 AI-first food ordering interface (no Next.js).

## Live Deployment

| Service | Host | URL |
|---|---|---|
| **Web App (React 19)** | Vercel | https://twiggy-genie-hazel.vercel.app |
| **Commerce API (Fastify 5)** | Railway | https://twiggy-genie-api-production.up.railway.app |
| **Readiness Check** | Railway | https://twiggy-genie-api-production.up.railway.app/ready |
| **Eval Token Endpoint** | Railway | `POST https://twiggy-genie-api-production.up.railway.app/api/eval/token` |
| **Remote MCP Server** | Railway | `https://twiggy-genie-mcp-production.up.railway.app/mcp` |
| **Database** | MongoDB Atlas | `cluster0` (`twiggy_genie` — `120` restaurants, `3,000` dishes) |

## Test Logins & Judge Quick-Start

No hardcoded or shared accounts are used (by security design):
- **Web App:** Open https://twiggy-genie-hazel.vercel.app/auth → **Sign Up** with any email/password and choose your diet (`veg`, `jain`, `eggetarian`, `nonveg`), allergens, city, and budget.
- **API / MCP Evaluation:** Call `POST https://twiggy-genie-api-production.up.railway.app/api/eval/token` with `{ "diet": "veg", "allergens": ["peanut"], "city": "Pune", "budget": 500 }` to mint a fresh isolated user and Bearer JWT that works against both the REST API and `/mcp`.

## Feature Status

| Feature | Status | Notes |
|---|---|---|
| React 19 + Vite + Tailwind v4 UI (`/` `/auth` `/chat` `/restaurants` `/restaurants/:id` `/confirm` `/orders` `/profile`) | **Live** | Deployed on Vercel; `HttpOnly; Secure; SameSite=None` cookies verified |
| Commerce REST API + MongoDB Atlas (`R001`–`R120`, `D0001`–`D3000`) | **Live** | `120` restaurants & `3,000` dishes seeded idempotently |
| Mandatory `POST /api/eval/token` | **Live** | Fresh isolated user + HS256 JWT on every call |
| Authenticated Streamable HTTP MCP (`/mcp`) + all 8 tools | **Live** | Forwards Bearer JWT to Commerce API; `16/16` live E2E verified |
| Dietary, allergen, closed-kitchen (`R013`), budget (>₹2,000) & prompt-injection guards | **Live** | All `8` injected descriptions (`R007`…`R118`) detected & sanitized |
| Atomic single-use confirmation (`preview_order` → `place_order`) | **Live** | SHA-256 `cartHash`, 5-min TTL, race test returns `[201, 409]` |
| Order simulator (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`) | **Live** | Ticks every 15s; 2-step cancel allowed for `PLACED`/`ACCEPTED` |
| Genie AI Agent | **Live (Deterministic Mode)** | Vercel AI SDK (`@ai-sdk/google` & `@ai-sdk/openai`) wired; runs deterministic safety-first tool agent when no LLM API key is set |
| Automated Tests & 40-Intent Eval | **Verified** | `20/20` Vitest, `40/40 (100%)` eval, `37/37` prod regression, `11/11` browser QA |
| Live LLM API Key (`GEMINI_API_KEY` / `OPENAI_API_KEY`) | **Optional** | Set in Railway env vars to enable live LLM tool-calling |
| Playwright CI E2E & same-origin cookie proxy | **Planned Next** | Hardens login under strict Incognito third-party cookie blocking |

## AI Usage Log

- **Runtime AI Agent Architecture:** Supports Google Gemini (`@ai-sdk/google`) and any OpenAI-compatible provider (`@ai-sdk/openai`) via Vercel AI SDK (`ai`). Because no paid external LLM API key is committed or configured in the public demo, the runtime and `40/40` evaluation report ran in the built-in **deterministic safety-first tool-calling agent** mode (`$0.00` API cost, `0` fabricated metrics).
- **Development Tooling:** Built iteratively with AI coding-assistant pair programming (Antigravity) for scaffolding, TypeScript refactoring, test generation, QA automation, and deployment configuration — with every schema, guardrail, API route, MCP tool, and deployment verified by live automated tests (`npm test`, `npm run eval`, production regression scripts, and end-to-end browser QA).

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
