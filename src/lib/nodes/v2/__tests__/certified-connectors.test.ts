import { describe, expect, it } from "vitest";
import { getCertifiedConnectorMatrix, PRIORITY_CERTIFIED_CONNECTORS } from "../connector-certification";
import { isCronDueInTimezone } from "@/lib/engine/v2/trigger-scheduler";

describe("Phase 3: Priority Connector Certification & Timezone Cron Scheduler", () => {
  it("certifies all 10+ priority connectors with real schemas and routing/executors", () => {
    const matrix = getCertifiedConnectorMatrix();
    expect(matrix).toHaveLength(PRIORITY_CERTIFIED_CONNECTORS.length);
    for (const row of matrix) {
      expect(row.certified).toBe(true);
      expect(row.hasSchema).toBe(true);
      expect(row.hasExecutionOrRouting).toBe(true);
    }
  });

  it("evaluates cron expressions in target IANA timezones (e.g. Asia/Kolkata)", () => {
    // 2026-12-22T04:30:00Z is 10:00 AM IST (Asia/Kolkata = UTC+05:30)
    const utcDate = new Date("2026-12-22T04:30:00.000Z");
    expect(isCronDueInTimezone("0 10 * * *", "Asia/Kolkata", utcDate)).toBe(true);
    expect(isCronDueInTimezone("0 10 * * *", "UTC", utcDate)).toBe(false);
    expect(isCronDueInTimezone("*/15 * * * *", "Asia/Kolkata", utcDate)).toBe(true);
  });
});
