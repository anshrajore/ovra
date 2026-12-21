import { describe, expect, it } from "vitest";
import { scanContentForSecretLeaks } from "../secret-leak-guardian";

describe("Secret-Leak Guardian Agent", () => {
  it("detects exposed OpenAI, Anthropic, Google, GitHub, Slack, and private keys", () => {
    const sample = [
      `const a = "${["sk-proj", "abcdefghijklmnopqrstuvwxyz123456"].join("-")}";`,
      `const b = "${["sk-ant", "api03", "abcdefghijklmnopqrstuvwxyz"].join("-")}";`,
      `const c = "${["AIza", "SyTestValue1234567890abcdefghijklmno"].join("")}";`,
      `const d = "${["ghp", "1234567890abcdefghijklmnopqrstuvwxyz"].join("_")}";`,
      `const e = "${["xoxb", "123456789012", "123456789012", "abcdefghij"].join("-")}";`,
      ["-----BEGIN", "PRIVATE KEY-----"].join(" "),
    ].join("\n");

    const findings = scanContentForSecretLeaks("src/lib/demo.ts", sample);
    const ids = findings.map((f) => f.ruleId);
    expect(ids).toContain("OPENAI_API_KEY");
    expect(ids).toContain("ANTHROPIC_API_KEY");
    expect(ids).toContain("GOOGLE_API_KEY");
    expect(ids).toContain("GITHUB_TOKEN");
    expect(ids).toContain("SLACK_TOKEN");
    expect(ids).toContain("PRIVATE_KEY_PEM");
    expect(findings.every((f) => !f.redactedMatch.includes("abcdefghijklmnopqrstuvwxyz"))).toBe(true);
  });

  it("flags server-only process.env access in 'use client' components while allowing NEXT_PUBLIC_", () => {
    const clientCode = [
      '"use client";',
      "const pub = process.env.NEXT_PUBLIC_SUPABASE_URL;",
      "const sec = process.env.SUPABASE_SERVICE_ROLE_KEY;",
    ].join("\n");

    const findings = scanContentForSecretLeaks("src/components/bad.tsx", clientCode);
    expect(findings).toHaveLength(1);
    expect(findings[0].ruleId).toBe("CLIENT_SERVER_ENV_LEAK");
  });
});
