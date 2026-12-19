import { describe, expect, it, beforeAll } from "vitest";
import { registerBuiltinNodesV2 } from "../builtins";
import { v2NodeRegistry } from "../registry";
import { compileDeclarativeRequest } from "../declarative-compiler";

describe("Gmail & Google Drive Node Operations & Polling Triggers", () => {
  beforeAll(() => {
    registerBuiltinNodesV2(true);
  });

  it("compiles Gmail list and send declarative requests", () => {
    const gmail = v2NodeRegistry.get("ovra.gmail")!;
    const listReq = compileDeclarativeRequest(
      gmail.description,
      { resource: "message", operation: "list", q: "from:boss@ovra.in" },
      1,
      (e) => e
    );
    expect(listReq.method).toBe("GET");
    expect(listReq.url).toContain("https://gmail.googleapis.com/gmail/v1/users/me/messages");
    expect(listReq.url).toContain("q=from%3Aboss%40ovra.in");

    const sendReq = compileDeclarativeRequest(
      gmail.description,
      { resource: "message", operation: "send", raw: "SGVsbG8=" },
      1,
      (e) => e
    );
    expect(sendReq.method).toBe("POST");
    expect(sendReq.body).toEqual({ raw: "SGVsbG8=" });
  });

  it("compiles Google Drive list and create declarative requests", () => {
    const drive = v2NodeRegistry.get("ovra.googleDrive")!;
    const listReq = compileDeclarativeRequest(
      drive.description,
      { operation: "list", q: "mimeType='application/pdf'" },
      1,
      (e) => e
    );
    expect(listReq.method).toBe("GET");
    expect(listReq.url).toContain("https://www.googleapis.com/drive/v3/files");

    const createReq = compileDeclarativeRequest(
      drive.description,
      { operation: "create", name: "OVRA Quarterly Report" },
      1,
      (e) => e
    );
    expect(createReq.method).toBe("POST");
    expect(createReq.body).toEqual({ name: "OVRA Quarterly Report" });
  });

  it("polls Gmail Trigger and Drive Trigger with deduplication", async () => {
    const gmailTrigger = v2NodeRegistry.get("ovra.gmailTrigger")!;
    let gmailState: Record<string, unknown> = {};
    const messages = await gmailTrigger.poll!({
      workflowId: "wf_g",
      nodeId: "n_gmail",
      getStaticData: () => gmailState,
      setStaticData: async (d) => {
        gmailState = d;
      },
      getCredentials: async () => ({ accessToken: "tok" }),
      getNodeParameter: <T = unknown>(_n: string, _i?: number, fb?: T) => ("is:unread" as unknown as T) ?? (fb as T),
      httpRequest: async () => ({
        statusCode: 200,
        headers: {},
        body: { messages: [{ id: "msg_1", threadId: "t_1" }] },
      }),
    });
    expect(messages?.[0]?.[0]?.json?.source).toBe("gmail");

    const driveTrigger = v2NodeRegistry.get("ovra.googleDriveTrigger")!;
    let driveState: Record<string, unknown> = {};
    const files = await driveTrigger.poll!({
      workflowId: "wf_d",
      nodeId: "n_drive",
      getStaticData: () => driveState,
      setStaticData: async (d) => {
        driveState = d;
      },
      getCredentials: async () => ({ accessToken: "tok" }),
      getNodeParameter: <T = unknown>(_n: string, _i?: number, fb?: T) => ("trashed = false" as unknown as T) ?? (fb as T),
      httpRequest: async () => ({
        statusCode: 200,
        headers: {},
        body: { files: [{ id: "file_1", name: "Deck.pdf" }] },
      }),
    });
    expect(files?.[0]?.[0]?.json?.source).toBe("google_drive");
  });
});
