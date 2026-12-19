import { describe, expect, it } from "vitest";
import {
  GOOGLE_WORKSPACE_SCOPES,
  buildGoogleAuthorizeUrl,
  generatePkcePair,
} from "@/lib/security/google-oauth";

describe("Google Workspace OAuth2 PKCE Helper", () => {
  it("generates unique high-entropy PKCE verifiers and S256 challenges", () => {
    const a = generatePkcePair();
    const b = generatePkcePair();
    expect(a.verifier).not.toBe(b.verifier);
    expect(a.challenge).not.toBe(b.challenge);
    expect(a.verifier).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(a.challenge).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("includes offline access, consent prompt, and openid/email/profile scopes", () => {
    const { challenge } = generatePkcePair();
    const url = new URL(
      buildGoogleAuthorizeUrl({
        clientId: "test-client",
        redirectUri: "https://ovra.app/api/v1/oauth/google/callback",
        state: "state-xyz",
        codeChallenge: challenge,
      })
    );
    expect(url.searchParams.get("access_type")).toBe("offline");
    expect(url.searchParams.get("prompt")).toBe("consent");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("state")).toBe("state-xyz");
    const scopes = (url.searchParams.get("scope") || "").split(" ");
    expect(scopes.length).toBe(GOOGLE_WORKSPACE_SCOPES.length);
    expect(scopes).toContain("openid");
    expect(scopes).toContain("email");
    expect(scopes).toContain("profile");
  });
});
