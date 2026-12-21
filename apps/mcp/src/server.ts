import { buildMcpApp } from "./app.js";
import { env } from "./env.js";

const app = buildMcpApp();
const server = app.listen(env.MCP_PORT, env.MCP_HOST, () => {
  console.log(
    `Twiggy Genie MCP Server (Streamable HTTP) listening on http://${env.MCP_HOST}:${env.MCP_PORT}/mcp`
  );
  console.log(`Connected to Commerce API at ${env.API_BASE_URL}`);
});

const shutdown = (signal: string) => {
  console.log(`Received ${signal}, shutting down MCP server...`);
  server.close(() => process.exit(0));
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
