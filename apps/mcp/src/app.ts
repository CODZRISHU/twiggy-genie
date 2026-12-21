import express, { type Request, type Response } from "express";
import jwt from "jsonwebtoken";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { env } from "./env.js";
import { createTwiggyMcpServer } from "./tools.js";

function extractAndVerifyBearer(req: Request): { token: string; userId: string } | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.toLowerCase().startsWith("bearer ")) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    });
    if (typeof decoded === "string" || !decoded.sub) {
      return null;
    }
    return { token, userId: decoded.sub };
  } catch {
    return null;
  }
}

export function buildMcpApp(options?: { apiBaseUrl?: string }) {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  // Permissive CORS for MCP clients & MCP Inspector (auth enforced via Bearer JWT)
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (env.CORS_ORIGINS === "*" && origin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
    } else if (origin && env.CORS_ORIGINS.split(",").map((s) => s.trim()).includes(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
    }
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, Mcp-Session-Id, Last-Event-ID"
    );
    res.setHeader("Access-Control-Expose-Headers", "Mcp-Session-Id");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      service: "twiggy-genie-mcp",
      transport: "streamable-http",
      endpoint: "/mcp",
      apiBaseUrl: env.API_BASE_URL,
      timestamp: new Date().toISOString(),
    });
  });

  // Streamable HTTP MCP Endpoint (stateless per-request, strictly authenticated via Bearer JWT)
  app.post("/mcp", async (req: Request, res: Response) => {
    const auth = extractAndVerifyBearer(req);
    if (!auth) {
      res
        .status(401)
        .set("WWW-Authenticate", 'Bearer realm="twiggy-genie-mcp"')
        .json({
          jsonrpc: "2.0",
          error: {
            code: -32001,
            message: "Unauthorized: valid Bearer JWT token required.",
          },
          id: null,
        });
      return;
    }

    const server = createTwiggyMcpServer(auth.token, options?.apiBaseUrl);
    try {
      const transport = new StreamableHTTPServerTransport({
        sessionIdGenerator: undefined,
      });
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
      res.on("close", () => {
        void transport.close();
        void server.close();
      });
    } catch (err) {
      console.error("MCP request error:", err);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: "2.0",
          error: {
            code: -32603,
            message: "Internal MCP server error.",
          },
          id: null,
        });
      }
    }
  });

  // Stateless transport: GET & DELETE return 405 Method Not Allowed per MCP Streamable HTTP spec
  app.get("/mcp", (_req, res) => {
    res.status(405).json({
      jsonrpc: "2.0",
      error: {
        code: -32000,
        message: "Method not allowed in stateless Streamable HTTP mode. Use POST /mcp.",
      },
      id: null,
    });
  });

  app.delete("/mcp", (_req, res) => {
    res.status(405).json({
      jsonrpc: "2.0",
      error: {
        code: -32000,
        message: "Method not allowed in stateless Streamable HTTP mode.",
      },
      id: null,
    });
  });

  return app;
}
