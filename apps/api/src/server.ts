import { prisma } from "@twiggy/database";
import { buildApp } from "./app.js";
import { env } from "./env.js";
import { startOrderSimulator, stopOrderSimulator } from "./services/order-simulator.js";

async function main() {
  const app = await buildApp();

  await app.listen({ port: env.API_PORT, host: env.API_HOST });
  app.log.info(`Twiggy Genie Commerce API listening on http://${env.API_HOST}:${env.API_PORT}`);

  startOrderSimulator({
    info: (msg) => app.log.info(msg),
    error: (err, msg) => app.log.error(err, msg),
  });

  const shutdown = async (signal: string) => {
    app.log.info(`Received ${signal}, shutting down gracefully...`);
    stopOrderSimulator();
    await app.close();
    await prisma.$disconnect();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((err) => {
  console.error("Failed to start Twiggy Genie API:", err);
  process.exit(1);
});
