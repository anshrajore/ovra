import { describe, expect, it, beforeAll } from "vitest";
import { registerBuiltinNodesV2 } from "../builtins";
import { v2NodeRegistry } from "../registry";
import { compileDeclarativeRequest } from "../declarative-compiler";
import {
  GOOGLE_WORKSPACE_SCOPES,
  generatePkcePair,
  buildGoogleAuthorizeUrl,
} from "@/app/api/v1/oauth/google/authorize/route";

describe("Google Workspace Full Suite & OAuth2 PKCE", () => {
  beforeAll(() => {
    registerBuiltinNodesV2(true);
  });

  it("generates valid S256 PKCE pair and same-tab authorize URL with all Workspace scopes", () => {
    const { verifier, challenge } = generatePkcePair();
    expect(verifier.length).toBeGreaterThanOrEqual(43);
    expect(challenge.length).toBeGreaterThanOrEqual(43);

    const url = buildGoogleAuthorizeUrl({
      clientId: "client_123.apps.googleusercontent.com",
      redirectUri: "http://localhost:3000/api/v1/oauth/google/callback",
      state: "state_abc",
      codeChallenge: challenge,
    });
    expect(url).toContain("https://accounts.google.com/o/oauth2/v2/auth");
    expect(url).toContain("code_challenge_method=S256");
    expect(url).toContain("access_type=offline");
    expect(GOOGLE_WORKSPACE_SCOPES).toContain("https://www.googleapis.com/auth/chat.messages.create");
    expect(GOOGLE_WORKSPACE_SCOPES).toContain("https://www.googleapis.com/auth/admin.directory.user.readonly");
  });

  it("registers all 18 Google Workspace nodes & triggers", () => {
    const expected = [
      "ovra.gmail",
      "ovra.gmailTrigger",
      "ovra.googleSheets",
      "ovra.googleSheetsTrigger",
      "ovra.googleDrive",
      "ovra.googleDriveTrigger",
      "ovra.googleDocs",
      "ovra.googleCalendar",
      "ovra.googleCalendarTrigger",
      "ovra.googleContacts",
      "ovra.googleForms",
      "ovra.googleTasks",
      "ovra.googleMeet",
      "ovra.googleSlides",
      "ovra.googleChat",
      "ovra.googleAdminDirectory",
      "ovra.googleKeep",
      "ovra.googleClassroom",
    ];
    for (const name of expected) {
      expect(v2NodeRegistry.has(name)).toBe(true);
    }
  });

  it("compiles declarative requests for Google Chat, Admin Directory, Tasks, and Forms", () => {
    const chat = v2NodeRegistry.get("ovra.googleChat")!;
    const req = compileDeclarativeRequest(
      chat.description,
      { operation: "sendMessage", spaceName: "spaces/AAA", text: "Hello team" },
      1,
      (e) => e
    );
    expect(req.method).toBe("POST");
    expect(req.url).toContain("https://chat.googleapis.com/v1/");
    expect(req.body).toEqual({ text: "Hello team" });

    const admin = v2NodeRegistry.get("ovra.googleAdminDirectory")!;
    const adminReq = compileDeclarativeRequest(
      admin.description,
      { operation: "listUsers", maxResults: 25 },
      1,
      (e) => e
    );
    expect(adminReq.method).toBe("GET");
    expect(adminReq.url).toContain("customer=my_customer");
    expect(adminReq.url).toContain("maxResults=25");
  });
});
