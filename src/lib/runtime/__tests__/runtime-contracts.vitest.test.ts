import { describe, expect, it } from "vitest";
import { runRuntimeContractTests } from "./runtime-contracts.test";

describe("Legacy Runtime Contract Suite", () => {
  it("passes all runtime contract assertions", async () => {
    const res = await runRuntimeContractTests();
    expect(res.passed).toBe(true);
    expect(res.details.length).toBeGreaterThan(0);
  });
});
