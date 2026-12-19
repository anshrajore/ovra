import { describe, expect, it, beforeAll } from "vitest";
import { registerBuiltinNodesV2 } from "../builtins";
import { v2NodeRegistry } from "../registry";
import { makePollCtx } from "./poll-test-helper";

describe("Extended Flow & Trigger Nodes (Filter, Aggregate, SplitOut, StopAndError, Schedule, Error)", () => {
  beforeAll(() => {
    registerBuiltinNodesV2(true);
  });

  it("filters items and preserves pairedItem lineage", async () => {
    const filter = v2NodeRegistry.get("ovra.filter")!;
    const out = await filter.execute!(
      makePollCtx({
        getInputData: () => [{ json: { tier: "pro" } }, { json: { tier: "free" } }],
        getNodeParameter: <T = unknown>(name: string) =>
          (name === "field" ? "tier" : name === "operator" ? "equals" : "pro") as unknown as T,
      })
    );
    expect(out[0]).toHaveLength(1);
    expect(out[0][0].json.tier).toBe("pro");
    expect(out[0][0].pairedItem).toEqual({ item: 0 });
  });

  it("aggregates items and splits out array fields", async () => {
    const agg = v2NodeRegistry.get("ovra.aggregate")!;
    const aggOut = await agg.execute!(
      makePollCtx({
        getInputData: () => [{ json: { id: 1 } }, { json: { id: 2 } }],
        getNodeParameter: <T = unknown>() => "rows" as unknown as T,
      })
    );
    expect(aggOut[0][0].json.count).toBe(2);

    const splitOut = v2NodeRegistry.get("ovra.splitOut")!;
    const splitRes = await splitOut.execute!(
      makePollCtx({
        getInputData: () => [{ json: { rows: [{ x: 10 }, { x: 20 }] } }],
        getNodeParameter: <T = unknown>() => "rows" as unknown as T,
      })
    );
    expect(splitRes[0]).toHaveLength(2);
    expect(splitRes[0][1].json.x).toBe(20);
  });

  it("throws structured error in Stop and Error and emits metadata in Schedule/Error triggers", async () => {
    const stop = v2NodeRegistry.get("ovra.stopAndError")!;
    await expect(
      stop.execute!(
        makePollCtx({
          getNodeParameter: <T = unknown>() => "Invalid payload" as unknown as T,
        })
      )
    ).rejects.toThrow("Invalid payload");

    const schedule = v2NodeRegistry.get("ovra.scheduleTrigger")!;
    const schedOut = await schedule.execute!(
      makePollCtx({
        getNodeParameter: <T = unknown>(name: string) =>
          (name === "cronExpression" ? "*/5 * * * *" : "Asia/Kolkata") as unknown as T,
      })
    );
    expect(schedOut[0][0].json.source).toBe("schedule");
    expect(schedOut[0][0].json.cronExpression).toBe("*/5 * * * *");

    const errTrig = v2NodeRegistry.get("ovra.errorTrigger")!;
    const errOut = await errTrig.execute!(makePollCtx());
    expect(errOut[0]).toHaveLength(1);
  });
});
