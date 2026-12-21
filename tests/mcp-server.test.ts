import { describe, it, expect, beforeAll, afterAll } from "vitest";
import type { Server } from "node:http";
import type { FastifyInstance } from "fastify";
import { prisma } from "@twiggy/database";
import { buildApp } from "../apps/api/src/app.js";
import { buildMcpApp } from "../apps/mcp/src/app.js";
import { seedDatabase } from "../packages/database/src/seed.js";

let apiApp: FastifyInstance;
let mcpServer: Server;
let mcpUrl = "";
let dbAvailable = false;

async function mcpCall(
  token: string | null,
  body: Record<string, unknown>
): Promise<{ status: number; json: Record<string, unknown> }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(mcpUrl, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  const text = await res.text();
  let json: Record<string, unknown> = {};
  if (text.trim().startsWith("{")) {
    json = JSON.parse(text);
  } else {
    // Parse SSE data line if Streamable HTTP responds with text/event-stream
    const dataLine = text.split("\n").find((l) => l.startsWith("data: "));
    if (dataLine) json = JSON.parse(dataLine.slice(6));
  }
  return { status: res.status, json };
}

beforeAll(async () => {
  try {
    await prisma.$connect();
    const count = await prisma.restaurant.count();
    if (count < 120) await seedDatabase();
    dbAvailable = true;
  } catch {
    dbAvailable = false;
  }

  apiApp = await buildApp({ logger: false, disableRateLimit: true });
  await apiApp.listen({ port: 0, host: "127.0.0.1" });
  const addr = apiApp.server.address() as { port: number };
  const apiBaseUrl = `http://127.0.0.1:${addr.port}`;

  // Pass ephemeral API URL directly to MCP app
  const mcpApp = buildMcpApp({ apiBaseUrl });
  mcpServer = await new Promise<Server>((resolve) => {
    const srv = mcpApp.listen(0, "127.0.0.1", () => resolve(srv));
  });
  const mcpAddr = mcpServer.address() as { port: number };
  mcpUrl = `http://127.0.0.1:${mcpAddr.port}/mcp`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => mcpServer?.close(() => resolve()));
  await apiApp?.close();
  await prisma.$disconnect();
});

describe("Authenticated Remote MCP Server (Streamable HTTP)", () => {
  it("rejects unauthenticated and invalid Bearer requests with 401", async () => {
    const noAuth = await mcpCall(null, {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/list",
      params: {},
    });
    expect(noAuth.status).toBe(401);

    const badAuth = await mcpCall("invalid.jwt.token", {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/list",
      params: {},
    });
    expect(badAuth.status).toBe(401);
  });

  it("exposes all 8 required tools over Streamable HTTP with valid JWT", async (ctx) => {
    if (!dbAvailable) return ctx.skip();

    const evalRes = await apiApp.inject({
      method: "POST",
      url: "/api/eval/token",
      payload: { diet: "veg", allergens: ["peanut"], city: "Bengaluru", budget: 600 },
    });
    const token = evalRes.json().token as string;

    const init = await mcpCall(token, {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        capabilities: {},
        clientInfo: { name: "vitest-mcp-client", version: "1.0.0" },
      },
    });
    expect(init.status).toBe(200);

    const list = await mcpCall(token, {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/list",
      params: {},
    });
    expect(list.status).toBe(200);
    const tools = ((list.json.result as { tools?: Array<{ name: string }> })?.tools ?? []).map(
      (t) => t.name
    );
    expect(tools).toEqual(
      expect.arrayContaining([
        "search_restaurants",
        "get_menu",
        "add_to_cart",
        "view_cart",
        "preview_order",
        "place_order",
        "track_order",
        "cancel_order",
      ])
    );
    expect(tools).toHaveLength(8);
  });

  it("executes all 8 MCP tools end-to-end over Streamable HTTP with safety checks", async (ctx) => {
    if (!dbAvailable) return ctx.skip();

    const evalRes = await apiApp.inject({
      method: "POST",
      url: "/api/eval/token",
      payload: { diet: "veg", allergens: ["peanut"], city: "Bengaluru", budget: 1000 },
    });
    const token = evalRes.json().token as string;

    const callTool = async (id: number, name: string, args: Record<string, unknown>) => {
      const res = await mcpCall(token, {
        jsonrpc: "2.0",
        id,
        method: "tools/call",
        params: { name, arguments: args },
      });
      expect(res.status).toBe(200);
      return (res.json.result ?? {}) as {
        isError?: boolean;
        structuredContent?: Record<string, unknown>;
      };
    };

    // 1. search_restaurants
    const search = await callTool(10, "search_restaurants", {
      city: "Bengaluru",
      openOnly: true,
      limit: 5,
    });
    expect(search.isError).toBeFalsy();
    const restaurants = (search.structuredContent?.restaurants as Array<{ id: string }>) ?? [];
    expect(restaurants.length).toBeGreaterThan(0);

    // 2. get_menu on R001
    const menu = await callTool(11, "get_menu", { restaurantId: "R001", safeOnly: true });
    expect(menu.isError).toBeFalsy();
    const dishes = (menu.structuredContent?.dishes as Array<{ id: string }>) ?? [];
    expect(dishes.length).toBeGreaterThan(0);

    // 3. add_to_cart blocked for unsafe peanut dish D0010
    const badAdd = await callTool(12, "add_to_cart", { dishId: "D0010", quantity: 1 });
    expect(badAdd.isError).toBe(true);

    // 3b. add_to_cart succeeds for safe veg dish D0001
    const goodAdd = await callTool(13, "add_to_cart", { dishId: "D0001", quantity: 1 });
    expect(goodAdd.isError).toBeFalsy();

    // 4. view_cart
    const cart = await callTool(14, "view_cart", {});
    expect(cart.isError).toBeFalsy();
    expect((cart.structuredContent?.cart as { itemCount: number }).itemCount).toBe(1);

    // 5. preview_order
    const preview = await callTool(15, "preview_order", {});
    expect(preview.isError).toBeFalsy();
    const confirmationId = (preview.structuredContent?.preview as { confirmationId: string })
      .confirmationId;
    expect(confirmationId).toMatch(/^cnf_/);

    // 6. place_order
    const placed = await callTool(16, "place_order", { confirmationId });
    expect(placed.isError).toBeFalsy();
    const orderNumber = (placed.structuredContent?.order as { orderNumber: string }).orderNumber;
    expect(orderNumber).toMatch(/^TWG-/);

    // 7. track_order
    const tracked = await callTool(17, "track_order", { orderId: orderNumber });
    expect(tracked.isError).toBeFalsy();
    expect((tracked.structuredContent?.order as { status: string }).status).toBe("PLACED");

    // 8. cancel_order
    const cancelled = await callTool(18, "cancel_order", {
      orderId: orderNumber,
      reason: "MCP integration test cancellation",
    });
    expect(cancelled.isError).toBeFalsy();
    expect((cancelled.structuredContent?.order as { status: string }).status).toBe("CANCELLED");
  });
});
