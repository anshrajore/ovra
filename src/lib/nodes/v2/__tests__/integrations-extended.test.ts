import { describe, expect, it, beforeAll } from "vitest";
import { registerBuiltinNodesV2 } from "../builtins";
import { v2NodeRegistry } from "../registry";
import { compileDeclarativeRequest } from "../declarative-compiler";

describe("SaaS, Messaging & AI Declarative Connectors", () => {
  beforeAll(() => {
    registerBuiltinNodesV2(true);
  });

  it("compiles Slack, Discord, Notion, GitHub, and Stripe declarative requests", () => {
    const slack = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.slack")!.description,
      { operation: "postMessage", channel: "#ops", text: "Deploy ready" },
      1,
      (e) => e
    );
    expect(slack.url).toBe("https://slack.com/api/chat.postMessage");
    expect(slack.body).toEqual({ channel: "#ops", text: "Deploy ready" });

    const discord = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.discord")!.description,
      { operation: "sendMessage", channelId: "12345", content: "Alert" },
      1,
      (e) => e
    );
    expect(discord.url).toBe("https://discord.com/api/v10/channels/12345/messages");

    const notion = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.notion")!.description,
      { operation: "search", query: "Q4 Roadmap" },
      1,
      (e) => e
    );
    expect(notion.url).toBe("https://api.notion.com/v1/search");

    const github = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.github")!.description,
      { operation: "createIssue", owner: "anshrajore", repo: "ovra", title: "Verify CI" },
      1,
      (e) => e
    );
    expect(github.url).toBe("https://api.github.com/repos/anshrajore/ovra/issues");

    const stripe = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.stripe")!.description,
      { operation: "listCustomers", limit: 25 },
      1,
      (e) => e
    );
    expect(stripe.url).toContain("https://api.stripe.com/v1/customers");
    expect(stripe.url).toContain("limit=25");
  });

  it("compiles OpenAI, Gemini, Anthropic, Telegram, and Resend declarative requests", () => {
    const openai = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.openai")!.description,
      { operation: "chatCompletion", model: "gpt-4o-mini", messages: [{ role: "user", content: "Hi" }] },
      1,
      (e) => e
    );
    expect(openai.url).toBe("https://api.openai.com/v1/chat/completions");

    const gemini = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.gemini")!.description,
      { operation: "generateContent", model: "gemini-2.5-flash", contents: [{ parts: [{ text: "Hi" }] }] },
      1,
      (e) => e
    );
    expect(gemini.url).toBe("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent");

    const anthropic = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.anthropic")!.description,
      { operation: "createMessage", model: "claude-3-5-sonnet-latest", max_tokens: 512, messages: [] },
      1,
      (e) => e
    );
    expect(anthropic.url).toBe("https://api.anthropic.com/v1/messages");

    const telegram = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.telegram")!.description,
      { operation: "sendMessage", botToken: "tok", chat_id: "99", text: "Ping" },
      1,
      (e) => e
    );
    expect(telegram.url).toBe("https://api.telegram.org/bottok/sendMessage");

    const resend = compileDeclarativeRequest(
      v2NodeRegistry.get("ovra.resend")!.description,
      { operation: "sendEmail", from: "hi@ovra.in", to: "user@ovra.in", subject: "Hi", html: "<p>Hi</p>" },
      1,
      (e) => e
    );
    expect(resend.url).toBe("https://api.resend.com/emails");
  });
});
