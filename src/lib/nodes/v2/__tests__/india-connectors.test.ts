import { describe, expect, it, beforeAll } from "vitest";
import { registerBuiltinNodesV2 } from "../builtins";
import { v2NodeRegistry } from "../registry";
import { compileDeclarativeRequest } from "../declarative-compiler";

describe("India-First Connectors (WhatsApp Cloud, Razorpay, UPI)", () => {
  beforeAll(() => {
    registerBuiltinNodesV2(true);
  });

  it("compiles WhatsApp Cloud API message request", () => {
    const wa = v2NodeRegistry.get("ovra.whatsAppCloud")!;
    const req = compileDeclarativeRequest(
      wa.description,
      { phoneNumberId: "100200300", to: "919876543210", text: "Order confirmed" },
      1,
      (e) => e
    );
    expect(req.method).toBe("POST");
    expect(req.url).toContain("https://graph.facebook.com/v20.0/100200300/messages");
  });

  it("compiles Razorpay payment link request", () => {
    const rzp = v2NodeRegistry.get("ovra.razorpay")!;
    const req = compileDeclarativeRequest(
      rzp.description,
      { operation: "createPaymentLink", amount: 50000, currency: "INR", description: "OVRA Pro" },
      1,
      (e) => e
    );
    expect(req.method).toBe("POST");
    expect(req.url).toBe("https://api.razorpay.com/v1/payment_links");
  });

  it("generates valid UPI deep link intent URI", async () => {
    const upi = v2NodeRegistry.get("ovra.upi")!;
    const out = await upi.execute!({
      executionId: "ex_1",
      workflowId: "wf_1",
      workspaceId: "ws_1",
      nodeId: "n_upi",
      nodeVersion: 1,
      mode: "manual",
      signal: new AbortController().signal,
      getInputData: () => [{ json: {} }],
      getNodeParameter: <T = unknown>(name: string, _idx?: number, fb?: T) => {
        const map: Record<string, unknown> = {
          vpa: "ovra@icici",
          payeeName: "OVRA Tech",
          amount: 499,
          tr: "TXN_101",
        };
        return (map[name] as T) ?? (fb as T);
      },
      getCredentials: async () => ({}),
      evaluateExpression: (e) => e,
      httpRequest: async () => ({ statusCode: 200, headers: {}, body: {} }),
      isNodeFeatureEnabled: () => true,
      logger: { info: () => {}, warn: () => {}, error: () => {} },
    });
    expect(String(out[0][0].json.upiUri)).toContain("upi://pay?");
    expect(String(out[0][0].json.upiUri)).toContain("pa=ovra%40icici");
  });
});
