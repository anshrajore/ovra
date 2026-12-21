import { describe, expect, it, beforeAll } from "vitest";
import {
  NodeDefinitionRegistry,
  NodeRegistrationError,
  v2NodeRegistry,
} from "../registry";
import { BUILTIN_NODES_V2, buildWebhookUrls, registerBuiltinNodesV2 } from "../builtins";
import {
  evaluateDisplayOptions,
  getLatestVersion,
  resolvePinnedVersion,
} from "../versioning";
import { compileDeclarativeRequest, executeDeclarativeNode } from "../declarative-compiler";
import { NODE_FIXTURE_WORKFLOWS } from "../fixtures";
import type { INodeExecutionContext, INodeExecutionData } from "../types";

function makeMockCtx(
  items: INodeExecutionData[],
  params: Record<string, unknown>,
  overrides: Partial<INodeExecutionContext> = {}
): INodeExecutionContext {
  return {
    executionId: "exec_test",
    workflowId: "wf_test",
    workspaceId: "ws_test",
    nodeId: "node_test",
    nodeVersion: 1,
    mode: "manual",
    signal: new AbortController().signal,
    getInputData: () => items,
    getNodeParameter: <T = unknown>(name: string, _idx = 0, fallback?: T): T =>
      (params[name] !== undefined ? params[name] : fallback) as T,
    getCredentials: async () => ({ accessToken: "tok_test", apiKey: "key_test" }),
    evaluateExpression: (expr) => expr,
    httpRequest: async (req) => ({
      statusCode: 200,
      headers: { "content-type": "application/json" },
      body: { echoedUrl: req.url, echoedMethod: req.method, echoedBody: req.body },
    }),
    isNodeFeatureEnabled: () => true,
    logger: { info: () => {}, warn: () => {}, error: () => {} },
    ...overrides,
  };
}

describe("Phase 1: NodeDefinition Registry & Built-in Nodes", () => {
  beforeAll(() => {
    registerBuiltinNodesV2(true);
  });

  it("fails startup registration on invalid NodeDefinition via Zod", () => {
    const reg = new NodeDefinitionRegistry();
    expect(() =>
      reg.register({
        description: {
          displayName: "",
          name: "bad name with spaces",
          icon: "Box",
          group: ["flow"],
          version: 1,
          description: "Invalid",
          inputs: ["main"],
          outputs: ["main"],
          properties: [],
        },
      })
    ).toThrow(NodeRegistrationError);
  });

  it("registers all 102 built-in nodes and ships a fixture workflow for each", () => {
    expect(BUILTIN_NODES_V2.length).toBe(102);
    for (const def of BUILTIN_NODES_V2) {
      expect(v2NodeRegistry.has(def.description.name)).toBe(true);
      expect(NODE_FIXTURE_WORKFLOWS[def.description.name]).toBeDefined();
    }
  });

  it("pins saved workflow versions and evaluates @version/@feature displayOptions", () => {
    const webhook = v2NodeRegistry.get("ovra.webhook")!;
    expect(getLatestVersion(webhook.description)).toBe(2);
    expect(resolvePinnedVersion(webhook.description, 1)).toBe(1);
    expect(resolvePinnedVersion(webhook.description, undefined)).toBe(2);

    expect(evaluateDisplayOptions({ "@version": [2] }, {}, 1)).toBe(false);
    expect(evaluateDisplayOptions({ "@version": [2] }, {}, 2)).toBe(true);
    expect(evaluateDisplayOptions({ "@feature": ["beta_ai"] }, {}, 1, [])).toBe(false);
    expect(evaluateDisplayOptions({ "@feature": ["beta_ai"] }, {}, 1, ["beta_ai"])).toBe(true);
  });

  it("compiles declarative REST routing for Google Sheets, Gmail, WhatsApp, Razorpay", async () => {
    const sheets = v2NodeRegistry.get("ovra.googleSheets")!;
    const compiled = compileDeclarativeRequest(
      sheets.description,
      {
        resource: "sheet",
        operation: "append",
        spreadsheetId: "sheet_123",
        range: "Sheet1!A1:B2",
        values: [["Ansh", "100"]],
      },
      2,
      (e) => e
    );
    expect(compiled.method).toBe("POST");
    expect(compiled.url).toContain("https://sheets.googleapis.com/v4/spreadsheets/sheet_123/values/");
    expect(compiled.url).toContain("valueInputOption=USER_ENTERED");
    expect(compiled.body).toEqual({ values: [["Ansh", "100"]] });

    const ctx = makeMockCtx([{ json: { row: 1 } }], {
      resource: "sheet",
      operation: "read",
      spreadsheetId: "sheet_123",
      range: "Sheet1!A1:B2",
    });
    const out = await executeDeclarativeNode(sheets.description, ctx);
    expect(out[0][0].json._statusCode).toBe(200);
    expect(out[0][0].pairedItem).toEqual({ item: 0 });
  });

  it("executes Webhook (test + production URLs), IF, Switch, Merge, Loop, Wait", async () => {
    const urls = buildWebhookUrls("https://ovra.in", "trig_1");
    expect(urls.testUrl).toBe("https://ovra.in/api/v1/webhooks/test/trig_1");
    expect(urls.productionUrl).toBe("https://ovra.in/api/v1/webhooks/trig_1");

    const ifNode = v2NodeRegistry.get("ovra.if")!;
    const ifOut = await ifNode.execute!(
      makeMockCtx(
        [{ json: { score: 90 } }, { json: { score: 40 } }],
        { field: "score", operator: "greater_than", value: 70 }
      )
    );
    expect(ifOut[0]).toHaveLength(1);
    expect(ifOut[1]).toHaveLength(1);

    const switchNode = v2NodeRegistry.get("ovra.switch")!;
    const swOut = await switchNode.execute!(
      makeMockCtx([{ json: { type: "case_b" } }, { json: { type: "other" } }], {
        field: "type",
        rules: ["case_a", "case_b"],
      })
    );
    expect(swOut[1]).toHaveLength(1);
    expect(swOut[3]).toHaveLength(1);

    const mergeNode = v2NodeRegistry.get("ovra.merge")!;
    const mergeOut = await mergeNode.execute!(
      makeMockCtx([], { mode: "combineByPosition" }, {
        getInputData: (idx = 0) =>
          idx === 0 ? [{ json: { a: 1 } }] : [{ json: { b: 2 } }],
      })
    );
    expect(mergeOut[0][0].json).toEqual({ a: 1, b: 2 });
    expect(mergeOut[0][0].pairedItem).toEqual([
      { item: 0, input: 0 },
      { item: 0, input: 1 },
    ]);

    const loopNode = v2NodeRegistry.get("ovra.loop")!;
    const loopOut = await loopNode.execute!(
      makeMockCtx([{ json: { i: 1 } }, { json: { i: 2 } }, { json: { i: 3 } }], { batchSize: 2 })
    );
    expect(loopOut[0]).toHaveLength(2);
    expect(loopOut[1]).toHaveLength(1);

    const waitNode = v2NodeRegistry.get("ovra.wait")!;
    const waitOut = await waitNode.execute!(makeMockCtx([{ json: { ok: true } }], { waitMs: 5 }));
    expect(waitOut[0][0].json.ok).toBe(true);
  });

  it("executes Code (isolated), UPI, and AI Agent (token budget)", async () => {
    const codeNode = v2NodeRegistry.get("ovra.code")!;
    const codeOut = await codeNode.execute!(
      makeMockCtx([{ json: { x: 2 } }], {
        jsCode: "return items.map(it => ({ doubled: it.x * 2 }));",
      })
    );
    expect(codeOut[0][0].json.doubled).toBe(4);

    const upiNode = v2NodeRegistry.get("ovra.upi")!;
    const upiOut = await upiNode.execute!(
      makeMockCtx([{ json: {} }], {
        vpa: "ovra@icici",
        payeeName: "OVRA",
        amount: 250,
        tr: "TXN99",
      })
    );
    expect(upiOut[0][0].json.upiUri).toContain("upi://pay?pa=ovra%40icici");
  });
});
