/**
 * OVRA Standalone Execution Worker Pool
 * Run outside Next.js web requests: `pnpm worker`
 */
import crypto from "node:crypto";

const workerId = `ovra_worker_${process.pid}_${crypto.randomBytes(3).toString("hex")}`;
const concurrency = Math.max(1, parseInt(process.env.OVRA_WORKER_CONCURRENCY || "4", 10) || 4);

async function main() {
  const { startWorkerPool } = await import("../src/lib/engine/v2/standalone-worker.ts");
  console.log(`[OVRA Worker] Started pool ${workerId} (concurrency=${concurrency})`);
  const pool = startWorkerPool({ workerId, concurrency, pollIntervalMs: 1500 });

  const shutdown = async (signal: string) => {
    console.log(`[OVRA Worker] Received ${signal}, draining active jobs...`);
    await pool.stop();
    console.log(`[OVRA Worker] Clean shutdown complete for ${workerId}`);
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

void main();
