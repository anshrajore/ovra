import { describe, expect, it } from "vitest";
import { inferProviderFromModel, invokeModelProvider, type TransportFn } from "../provider-router";
import {
  runBoundedAgentLoop,
  workspaceAgentMemory,
} from "../agent-runtime";
import { validateAiWorkflowPatch } from "../patch-validator";

describe("Phase 4 — Multi-Provider AI Router & Bounded Agent Runtime", () => {
  it("routes OpenAI, Anthropic, and Gemini models to their respective endpoints", async () => {
    const seenUrls: string[] = [];
    const transport: TransportFn = async (req) => {
      seenUrls.push(req.url);
      if (req.url.includes("api.openai.com/v1/responses")) {
        return {
          statusCode: 200,
          body: { output_text: "openai-ok", usage: { total_tokens: 42 } },
        };
      }
      if (req.url.includes("api.anthropic.com/v1/messages")) {
        return {
          statusCode: 200,
          body: {
            content: [{ type: "text", text: "anthropic-ok" }],
            usage: { input_tokens: 15, output_tokens: 20 },
          },
        };
      }
      return {
        statusCode: 200,
        body: {
          candidates: [{ content: { parts: [{ text: "gemini-ok" }] } }],
          usageMetadata: { totalTokenCount: 33 },
        },
      };
    };

    expect(inferProviderFromModel("gpt-4o-mini")).toBe("openai");
    expect(inferProviderFromModel("claude-3-5-sonnet-latest")).toBe("anthropic");
    expect(inferProviderFromModel("gemini-2.5-flash")).toBe("gemini");

    const openaiRes = await invokeModelProvider(
      {
        provider: "openai",
        model: "gpt-4o-mini",
        apiKey: "test-openai-credential",
        messages: [{ role: "user", content: "ping" }],
      },
      transport
    );
    expect(openaiRes.outputText).toBe("openai-ok");
    expect(openaiRes.tokensUsed).toBe(42);

    const anthropicRes = await invokeModelProvider(
      {
        provider: "anthropic",
        model: "claude-3-5-sonnet-latest",
        apiKey: "test-anthropic-credential",
        messages: [{ role: "user", content: "ping" }],
      },
      transport
    );
    expect(anthropicRes.outputText).toBe("anthropic-ok");
    expect(anthropicRes.tokensUsed).toBe(35);

    const geminiRes = await invokeModelProvider(
      {
        provider: "gemini",
        model: "gemini-2.5-flash",
        apiKey: "test-gemini-credential",
        messages: [{ role: "user", content: "ping" }],
      },
      transport
    );
    expect(geminiRes.outputText).toBe("gemini-ok");
    expect(geminiRes.tokensUsed).toBe(33);

    expect(seenUrls[0]).toBe("https://api.openai.com/v1/responses");
    expect(seenUrls[1]).toBe("https://api.anthropic.com/v1/messages");
    expect(seenUrls[2]).toContain("generativelanguage.googleapis.com");
  });

  it("executes a multi-step tool-calling loop and completes with tool trace", async () => {
    let turn = 0;
    const transport: TransportFn = async () => {
      turn += 1;
      if (turn === 1) {
        return {
          statusCode: 200,
          body: {
            output: [
              {
                type: "function_call",
                call_id: "call_1",
                name: "lookupOrder",
                arguments: JSON.stringify({ orderId: "ORD-100" }),
              },
            ],
            usage: { total_tokens: 100 },
          },
        };
      }
      return {
        statusCode: 200,
        body: {
          output_text: "Order ORD-100 is SHIPPED.",
          usage: { total_tokens: 80 },
        },
      };
    };

    const result = await runBoundedAgentLoop({
      workspaceId: "ws-tool-loop",
      sessionId: "sess-1",
      model: "gpt-4o-mini",
      apiKey: "test-openai-credential",
      systemPrompt: "Be concise.",
      userPrompt: "Check ORD-100",
      maxIterations: 4,
      tokenBudget: 1000,
      allowedTools: ["lookupOrder"],
      tools: {
        lookupOrder: {
          schema: {
            name: "lookupOrder",
            description: "Lookup order status",
            parameters: { type: "object", properties: { orderId: { type: "string" } } },
          },
          execute: async (args) => ({ orderId: args.orderId, status: "SHIPPED" }),
        },
      },
      transport,
    });

    expect(result.status).toBe("COMPLETED");
    expect(result.provider).toBe("openai");
    expect(result.iterationsUsed).toBe(2);
    expect(result.tokensUsed).toBe(180);
    expect(result.outputText).toBe("Order ORD-100 is SHIPPED.");
    expect(result.toolTrace).toHaveLength(1);
    expect(result.toolTrace[0]).toMatchObject({
      tool: "lookupOrder",
      status: "EXECUTED",
      result: { orderId: "ORD-100", status: "SHIPPED" },
    });
  });

  it("enforces token budget exhaustion, tool allowlists, and human approval gates", async () => {
    const budgetRes = await runBoundedAgentLoop({
      workspaceId: "ws-budget",
      model: "gpt-4o-mini",
      apiKey: "test-openai-credential",
      systemPrompt: "sys",
      userPrompt: "user",
      tokenBudget: 300,
      transport: async () => ({
        statusCode: 200,
        body: { output_text: "too expensive", usage: { total_tokens: 450 } },
      }),
    });
    expect(budgetRes.status).toBe("BUDGET_EXHAUSTED");

    const deniedRes = await runBoundedAgentLoop({
      workspaceId: "ws-denied",
      model: "gpt-4o-mini",
      apiKey: "test-openai-credential",
      systemPrompt: "sys",
      userPrompt: "user",
      allowedTools: ["safeTool"],
      transport: async () => ({
        statusCode: 200,
        body: {
          output: [{ type: "function_call", call_id: "c1", name: "dangerTool", arguments: "{}" }],
          usage: { total_tokens: 50 },
        },
      }),
    });
    expect(deniedRes.status).toBe("PERMISSION_DENIED");

    const approvalRes = await runBoundedAgentLoop({
      workspaceId: "ws-approval",
      model: "gpt-4o-mini",
      apiKey: "test-openai-credential",
      systemPrompt: "sys",
      userPrompt: "user",
      allowedTools: ["sendPayment"],
      tools: {
        sendPayment: {
          schema: { name: "sendPayment", description: "Pay", parameters: {} },
          requiresApproval: true,
          execute: async () => ({ paid: true }),
        },
      },
      transport: async () => ({
        statusCode: 200,
        body: {
          output: [
            {
              type: "function_call",
              call_id: "c2",
              name: "sendPayment",
              arguments: JSON.stringify({ amount: 500 }),
            },
          ],
          usage: { total_tokens: 50 },
        },
      }),
    });
    expect(approvalRes.status).toBe("APPROVAL_REQUIRED");
    expect(approvalRes.pendingApprovalTool).toEqual({
      name: "sendPayment",
      args: { amount: 500 },
    });
  });

  it("isolates workspace agent memory across workspaces", async () => {
    const transport: TransportFn = async () => ({
      statusCode: 200,
      body: { output_text: "remembered", usage: { total_tokens: 10 } },
    });

    await runBoundedAgentLoop({
      workspaceId: "ws_alpha",
      sessionId: "shared-session-id",
      model: "gpt-4o-mini",
      apiKey: "test-openai-credential",
      systemPrompt: "sys",
      userPrompt: "alpha secret note",
      transport,
    });

    expect(workspaceAgentMemory.getHistory("ws_alpha", "shared-session-id")).toHaveLength(2);
    expect(workspaceAgentMemory.getHistory("ws_beta", "shared-session-id")).toHaveLength(0);
  });

  it("validates AI-generated workflow patches and rejects cycles or unknown nodes", () => {
    const invalidCycle = validateAiWorkflowPatch({
      nodes: [
        { id: "n1", type: "ovra.webhook", label: "Start", config: {} },
        { id: "n2", type: "ovra.httpRequest", label: "HTTP", config: {} },
      ],
      edges: [
        { id: "e1", source: "n1", target: "n2" },
        { id: "e2", source: "n2", target: "n1" },
      ],
    });
    expect(invalidCycle.valid).toBe(false);

    const validPatch = validateAiWorkflowPatch({
      nodes: [
        { id: "n1", type: "ovra.webhook", label: "Start", config: {} },
        { id: "n2", type: "ovra.httpRequest", label: "HTTP", config: {} },
      ],
      edges: [{ id: "e1", source: "n1", target: "n2" }],
    });
    expect(validPatch.valid).toBe(true);
  });
});
