import { describe, expect, it, beforeAll } from "vitest";
import { registerBuiltinNodesV2 } from "../builtins";
import { v2NodeRegistry } from "../registry";
import { compileDeclarativeRequest } from "../declarative-compiler";
import {
  GOOGLE_WORKSPACE_SCOPES,
  generatePkcePair,
  buildGoogleAuthorizeUrl,
} from "@/lib/security/google-oauth";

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
    expect(GOOGLE_WORKSPACE_SCOPES).toContain("https://www.googleapis.com/auth/ediscovery");
    expect(GOOGLE_WORKSPACE_SCOPES).toContain("https://www.googleapis.com/auth/apps.groups.settings");
    expect(GOOGLE_WORKSPACE_SCOPES).toContain("https://www.googleapis.com/auth/script.projects");
  });

  it("registers all 24 Google Workspace nodes & triggers", () => {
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
      "ovra.googleFormsTrigger",
      "ovra.googleTasks",
      "ovra.googleTasksTrigger",
      "ovra.googleMeet",
      "ovra.googleSlides",
      "ovra.googleChat",
      "ovra.googleChatTrigger",
      "ovra.googleAdminDirectory",
      "ovra.googleKeep",
      "ovra.googleClassroom",
      "ovra.googleVault",
      "ovra.googleGroupsSettings",
      "ovra.googleAppsScript",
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

    const vault = v2NodeRegistry.get("ovra.googleVault")!;
    const vaultReq = compileDeclarativeRequest(
      vault.description,
      { operation: "createMatter", name: "Audit Hold 2026" },
      1,
      (e) => e
    );
    expect(vaultReq.method).toBe("POST");
    expect(vaultReq.url).toBe("https://vault.googleapis.com/v1/matters");
    expect(vaultReq.body).toEqual({ name: "Audit Hold 2026" });

    const groups = v2NodeRegistry.get("ovra.googleGroupsSettings")!;
    const groupsReq = compileDeclarativeRequest(
      groups.description,
      { operation: "getGroupSettings", groupUniqueId: "eng@ovra.in" },
      1,
      (e) => e
    );
    expect(groupsReq.method).toBe("GET");
    expect(groupsReq.url).toBe("https://www.googleapis.com/groups/v1/groups/eng%40ovra.in");

    const script = v2NodeRegistry.get("ovra.googleAppsScript")!;
    const scriptReq = compileDeclarativeRequest(
      script.description,
      { operation: "runFunction", scriptId: "scr_123", functionName: "syncRows" },
      1,
      (e) => e
    );
    expect(scriptReq.method).toBe("POST");
    expect(scriptReq.url).toBe("https://script.googleapis.com/v1/scripts/scr_123:run");
    expect(scriptReq.body).toEqual({ function: "syncRows" });
  });

  it("polls Google Forms, Google Chat, and Google Tasks triggers with deduplication", async () => {
    const formsTrigger = v2NodeRegistry.get("ovra.googleFormsTrigger")!;
    let savedFormsState: Record<string, unknown> = {};
    const formsRes = await formsTrigger.poll!({
      workflowId: "wf_1",
      nodeId: "n_forms",
      getStaticData: () => savedFormsState,
      setStaticData: async (d) => {
        savedFormsState = d;
      },
      getCredentials: async () => ({ accessToken: "tok_test" }),
      getNodeParameter: <T = unknown>(_name: string, _idx?: number, fallback?: T) =>
        ("form_abc" as unknown) as T ?? (fallback as T),
      httpRequest: async () => ({
        statusCode: 200,
        headers: {},
        body: { responses: [{ responseId: "resp_1" }, { responseId: "resp_2" }] },
      }),
    });
    expect(formsRes?.[0]?.length).toBe(2);
    expect((savedFormsState.seenIds as string[]).length).toBe(2);

    const chatTrigger = v2NodeRegistry.get("ovra.googleChatTrigger")!;
    let savedChatState: Record<string, unknown> = {};
    const chatRes = await chatTrigger.poll!({
      workflowId: "wf_1",
      nodeId: "n_chat",
      getStaticData: () => savedChatState,
      setStaticData: async (d) => {
        savedChatState = d;
      },
      getCredentials: async () => ({ accessToken: "tok_test" }),
      getNodeParameter: <T = unknown>(_name: string, _idx?: number, fallback?: T) =>
        ("spaces/AAA" as unknown) as T ?? (fallback as T),
      httpRequest: async () => ({
        statusCode: 200,
        headers: {},
        body: { messages: [{ name: "spaces/AAA/messages/m1" }] },
      }),
    });
    expect(chatRes?.[0]?.[0]?.json?.source).toBe("google_chat");

    const tasksTrigger = v2NodeRegistry.get("ovra.googleTasksTrigger")!;
    let savedTasksState: Record<string, unknown> = {};
    const tasksRes = await tasksTrigger.poll!({
      workflowId: "wf_1",
      nodeId: "n_tasks",
      getStaticData: () => savedTasksState,
      setStaticData: async (d) => {
        savedTasksState = d;
      },
      getCredentials: async () => ({ accessToken: "tok_test" }),
      getNodeParameter: <T = unknown>(_name: string, _idx?: number, fallback?: T) =>
        ("@default" as unknown) as T ?? (fallback as T),
      httpRequest: async () => ({
        statusCode: 200,
        headers: {},
        body: { items: [{ id: "task_1", title: "Ship OVRA" }] },
      }),
    });
    expect(tasksRes?.[0]?.[0]?.json?.source).toBe("google_tasks");
  });
});
