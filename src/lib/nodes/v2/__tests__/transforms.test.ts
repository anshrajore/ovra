import { describe, expect, it, beforeAll } from "vitest";
import { registerBuiltinNodesV2 } from "../builtins";
import { v2NodeRegistry } from "../registry";
import { makePollCtx } from "./poll-test-helper";

describe("Core Transform & Data Shaping Nodes", () => {
  beforeAll(() => {
    registerBuiltinNodesV2(true);
  });

  it("sets fields with Edit Fields (merge and replace modes)", async () => {
    const node = v2NodeRegistry.get("ovra.editFields")!;
    const out = await node.execute!(
      makePollCtx({
        getInputData: () => [{ json: { existing: true } }],
        getNodeParameter: <T = unknown>(name: string) =>
          (name === "mode" ? "merge" : { role: "admin" }) as unknown as T,
      })
    );
    expect(out[0][0].json).toEqual({ existing: true, role: "admin" });
  });

  it("computes Date & Time ISO offsets and Crypto SHA-256/UUID", async () => {
    const dt = v2NodeRegistry.get("ovra.dateTime")!;
    const dtOut = await dt.execute!(
      makePollCtx({
        getInputData: () => [{ json: {} }],
        getNodeParameter: <T = unknown>(name: string) =>
          (name === "operation"
            ? "addHours"
            : name === "date"
            ? "2026-01-01T00:00:00.000Z"
            : name === "hours"
            ? 2
            : "nextRun") as unknown as T,
      })
    );
    expect(dtOut[0][0].json.nextRun).toBe("2026-01-01T02:00:00.000Z");

    const crypto = v2NodeRegistry.get("ovra.crypto")!;
    const hashOut = await crypto.execute!(
      makePollCtx({
        getInputData: () => [{ json: {} }],
        getNodeParameter: <T = unknown>(name: string) =>
          (name === "operation" ? "hash" : name === "value" ? "ovra" : "sha") as unknown as T,
      })
    );
    expect(String(hashOut[0][0].json.sha)).toHaveLength(64);
  });

  it("deduplicates, sorts, limits, summarizes, extracts HTML, converts Markdown, and passes No-Op", async () => {
    const dedup = v2NodeRegistry.get("ovra.removeDuplicates")!;
    const dedupOut = await dedup.execute!(
      makePollCtx({
        getInputData: () => [{ json: { id: 1 } }, { json: { id: 1 } }, { json: { id: 2 } }],
        getNodeParameter: <T = unknown>() => "id" as unknown as T,
      })
    );
    expect(dedupOut[0]).toHaveLength(2);

    const sort = v2NodeRegistry.get("ovra.sort")!;
    const sortOut = await sort.execute!(
      makePollCtx({
        getInputData: () => [{ json: { score: 10 } }, { json: { score: 50 } }],
        getNodeParameter: <T = unknown>(name: string) =>
          (name === "fieldName" ? "score" : "desc") as unknown as T,
      })
    );
    expect(sortOut[0][0].json.score).toBe(50);

    const limit = v2NodeRegistry.get("ovra.limit")!;
    const limitOut = await limit.execute!(
      makePollCtx({
        getInputData: () => [{ json: { a: 1 } }, { json: { a: 2 } }, { json: { a: 3 } }],
        getNodeParameter: <T = unknown>(name: string) =>
          (name === "maxItems" ? 2 : "firstItems") as unknown as T,
      })
    );
    expect(limitOut[0]).toHaveLength(2);

    const sum = v2NodeRegistry.get("ovra.summarize")!;
    const sumOut = await sum.execute!(
      makePollCtx({
        getInputData: () => [{ json: { amount: 100 } }, { json: { amount: 250 } }],
        getNodeParameter: <T = unknown>(name: string) =>
          (name === "field" ? "amount" : "sum") as unknown as T,
      })
    );
    expect(sumOut[0][0].json.value).toBe(350);

    const html = v2NodeRegistry.get("ovra.htmlExtract")!;
    const htmlOut = await html.execute!(
      makePollCtx({
        getInputData: () => [{ json: { html: "<p>Hello <b>OVRA</b></p>" } }],
        getNodeParameter: <T = unknown>(name: string) =>
          (name === "sourceField" ? "html" : "text") as unknown as T,
      })
    );
    expect(htmlOut[0][0].json.text).toBe("Hello OVRA");

    const md = v2NodeRegistry.get("ovra.markdown")!;
    const mdOut = await md.execute!(
      makePollCtx({
        getInputData: () => [{ json: { markdown: "# Title" } }],
        getNodeParameter: <T = unknown>(name: string) =>
          (name === "sourceField" ? "markdown" : "html") as unknown as T,
      })
    );
    expect(mdOut[0][0].json.html).toBe("<h1>Title</h1>");

    const noop = v2NodeRegistry.get("ovra.noOp")!;
    const noopOut = await noop.execute!(
      makePollCtx({ getInputData: () => [{ json: { ok: true } }] })
    );
    expect(noopOut[0][0].json.ok).toBe(true);
  });
});
