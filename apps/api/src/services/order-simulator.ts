import { env } from "../env.js";
import { advanceActiveOrders } from "./order.service.js";

let timer: NodeJS.Timeout | null = null;
let running = false;

export function startOrderSimulator(logger?: { info: (msg: string) => void; error: (err: unknown, msg?: string) => void }): void {
  if (!env.ENABLE_ORDER_SIMULATOR || timer) return;

  logger?.info(`Order lifecycle simulator started (tick every ${env.ORDER_SIMULATOR_TICK_MS}ms)`);
  timer = setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const count = await advanceActiveOrders(false);
      if (count > 0) {
        logger?.info(`Order simulator advanced ${count} active order(s).`);
      }
    } catch (err) {
      logger?.error(err, "Order simulator tick error");
    } finally {
      running = false;
    }
  }, env.ORDER_SIMULATOR_TICK_MS);

  timer.unref();
}

export function stopOrderSimulator(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
