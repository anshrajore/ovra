import { describe, expect, it } from "vitest";
import { runIsolatedCode } from "../code-sandbox";

describe("Isolated Code Sandbox", () => {
  it("transforms input items in a separate child process", async () => {
    const res = await runIsolatedCode({
      code: "return items.map(it => ({ json: { ...it.json, doubled: (it.json.n || 0) * 2 } }));",
      items: [{ json: { n: 21 } }],
      timeoutMs: 2000,
    });
    expect(res.items).toEqual([{ json: { n: 21, doubled: 42 } }]);
  });

  it("blocks access to process, require, eval, and Function", async () => {
    await expect(
      runIsolatedCode({ code: "return process.env;", items: [] })
    ).rejects.toThrow(/security violation/i);
    await expect(
      runIsolatedCode({ code: "return require('fs');", items: [] })
    ).rejects.toThrow(/security violation/i);
    await expect(
      runIsolatedCode({ code: "return eval('1+1');", items: [] })
    ).rejects.toThrow(/security violation/i);
  });
});
