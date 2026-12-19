import { describe, expect, it, beforeAll } from "vitest";
import { registerBuiltinNodesV2 } from "../builtins";
import { v2NodeRegistry } from "../registry";
import { compileDeclarativeRequest } from "../declarative-compiler";

describe("Google Sheets Node Operations & Polling Trigger", () => {
  beforeAll(() => {
    registerBuiltinNodesV2(true);
  });

  it("compiles read, append, update, clear, and getMetadata requests", () => {
    const sheets = v2NodeRegistry.get("ovra.googleSheets")!;

    const readReq = compileDeclarativeRequest(
      sheets.description,
      { operation: "read", spreadsheetId: "sheet_1", range: "Leads!A1:D10" },
      2,
      (e) => e
    );
    expect(readReq.method).toBe("GET");
    expect(readReq.url).toBe("https://sheets.googleapis.com/v4/spreadsheets/sheet_1/values/Leads!A1%3AD10");

    const appendReq = compileDeclarativeRequest(
      sheets.description,
      { operation: "append", spreadsheetId: "sheet_1", range: "Leads!A1:D10", values: [["Ansh", "100"]] },
      2,
      (e) => e
    );
    expect(appendReq.method).toBe("POST");
    expect(appendReq.url).toContain(":append");
    expect(appendReq.url).toContain("valueInputOption=USER_ENTERED");
    expect(appendReq.body).toEqual({ values: [["Ansh", "100"]] });

    const clearReq = compileDeclarativeRequest(
      sheets.description,
      { operation: "clear", spreadsheetId: "sheet_1", range: "Leads!A2:D10" },
      2,
      (e) => e
    );
    expect(clearReq.method).toBe("POST");
    expect(clearReq.url).toContain(":clear");

    const metaReq = compileDeclarativeRequest(
      sheets.description,
      { operation: "getMetadata", spreadsheetId: "sheet_1" },
      2,
      (e) => e
    );
    expect(metaReq.method).toBe("GET");
    expect(metaReq.url).toBe("https://sheets.googleapis.com/v4/spreadsheets/sheet_1");
  });

  it("polls Google Sheets Trigger and tracks row cursor deduplication", async () => {
    const trigger = v2NodeRegistry.get("ovra.googleSheetsTrigger")!;
    let state: Record<string, unknown> = {};
    const first = await trigger.poll!({
      workflowId: "wf_sheets",
      nodeId: "n_sheets_trigger",
      getStaticData: () => state,
      setStaticData: async (d) => {
        state = d;
      },
      getCredentials: async () => ({ accessToken: "tok_test" }),
      getNodeParameter: <T = unknown>(name: string, _idx?: number, fallback?: T) =>
        (name === "spreadsheetId" ? "sheet_1" : "Sheet1!A1:Z500") as unknown as T ?? (fallback as T),
      httpRequest: async () => ({
        statusCode: 200,
        headers: {},
        body: { values: [["Name", "Email"], ["Asha", "asha@ovra.in"]] },
      }),
    });
    expect(first?.[0]?.length).toBe(2);
    expect(state.lastRowCount).toBe(2);

    const second = await trigger.poll!({
      workflowId: "wf_sheets",
      nodeId: "n_sheets_trigger",
      getStaticData: () => state,
      setStaticData: async (d) => {
        state = d;
      },
      getCredentials: async () => ({ accessToken: "tok_test" }),
      getNodeParameter: <T = unknown>(name: string, _idx?: number, fallback?: T) =>
        (name === "spreadsheetId" ? "sheet_1" : "Sheet1!A1:Z500") as unknown as T ?? (fallback as T),
      httpRequest: async () => ({
        statusCode: 200,
        headers: {},
        body: { values: [["Name", "Email"], ["Asha", "asha@ovra.in"]] },
      }),
    });
    expect(second).toBeNull();
  });
});
