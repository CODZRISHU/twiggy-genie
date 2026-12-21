# Deployment Guide — Vercel + Render/Railway + MongoDB Atlas

## Recommended Topology

| Service | Host | Why |
|---|---|---|
| **Database** | **MongoDB Atlas (Free M0)** | Built-in replica set (full Prisma transactions), single `DATABASE_URL`, works effortlessly with Vercel/Render/Railway. |
| **Web Frontend (`apps/web`)** | **Vercel** | Instant global CDN deploy for Vite React 19 SPA (`apps/web/vercel.json`). |
| **Commerce API (`apps/api`)** | **Render or Railway** | Long-lived Node process keeps the background order-lifecycle simulator running cleanly. |
| **MCP Server (`apps/mcp`)** | **Render or Railway** | Ideal for persistent Streamable HTTP connections without serverless timeout limits. |

## Step 1: MongoDB Atlas
1. Create a free M0 cluster in [MongoDB Atlas](https://cloud.mongodb.com).
2. Create a database user and allow network access (`0.0.0.0/0` for cloud hosts, or restricted IPs).
3. Copy your SRV URI:
   ```
   mongodb+srv://<USER>:<PASS>@<CLUSTER>.mongodb.net/twiggy_genie?retryWrites=true&w=majority
   ```
4. Push schema & seed dataset locally against Atlas:
   ```bash
   DATABASE_URL="<ATLAS_URI>" npm run db:push
   DATABASE_URL="<ATLAS_URI>" npm run db:seed
   ```

## Step 2: Deploy Commerce API & MCP Server (Render)
Use the included `render.yaml` Blueprint:
1. Push your repo to GitHub.
2. In Render → **New → Blueprint**, select `twiggy-genie`.
3. Set secrets:
   - `twiggy-genie-api`: `DATABASE_URL`, `CORS_ORIGINS` (your Vercel URL), and optional `GEMINI_API_KEY` / `OPENAI_API_KEY`.
   - `twiggy-genie-mcp`: `API_BASE_URL` (your deployed API URL) and the **exact same `JWT_SECRET`** as `twiggy-genie-api`.

## Step 3: Deploy Web Frontend (Vercel)
1. In Vercel → **Add New Project**, import `twiggy-genie`.
2. Root Directory: keep repo root (uses `apps/web/vercel.json`) OR set `apps/web`.
3. Environment Variables:
   - `VITE_API_URL=https://<your-api-service>.onrender.com`
   - `VITE_MCP_URL=https://<your-mcp-service>.onrender.com/mcp`
4. Deploy! Note: if your API is on a different domain from Vercel, keep `COOKIE_SECURE=true` and `COOKIE_SAME_SITE=none` on `apps/api`.
