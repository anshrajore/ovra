/**
 * OVRA Standalone Execution Worker
 * Run outside Next.js web requests: `pnpm worker`
 */
import crypto from "node:crypto";

const workerId = `ovra_worker_${process.pid}_${crypto.randomBytes(3).toString("hex")}`;
console.log(`[OVRA Worker] Started standalone worker ${workerId}`);

async function loop() {
  const { processNextDurableJob } = await import("../src/lib/engine/v2/standalone-worker.ts");
  while (true) {
    try {
      const worked = await processNextDurableJob(workerId);
      if (!worked) {
        await new Promise((r) => setTimeout(r, 1500));
      }
    } catch (err) {
      console.error("[OVRA Worker] Tick error:", err);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

void loop();
