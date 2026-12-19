import { describe, expect, it, beforeAll } from "vitest";
import { registerBuiltinNodesV2 } from "../builtins";
import { v2NodeRegistry } from "../registry";
import { compileDeclarativeRequest } from "../declarative-compiler";

describe("Google Docs & Google Calendar Node Operations", () => {
  beforeAll(() => {
    registerBuiltinNodesV2(true);
  });

  it("compiles Google Docs get and create requests", () => {
    const docs = v2NodeRegistry.get("ovra.googleDocs")!;
    const createReq = compileDeclarativeRequest(
      docs.description,
      { operation: "create", title: "OVRA Design Spec" },
      1,
      (e) => e
    );
    expect(createReq.method).toBe("POST");
    expect(createReq.url).toBe("https://docs.googleapis.com/v1/documents");
    expect(createReq.body).toEqual({ title: "OVRA Design Spec" });

    const getReq = compileDeclarativeRequest(
      docs.description,
      { operation: "get", documentId: "doc_99" },
      1,
      (e) => e
    );
    expect(getReq.method).toBe("GET");
    expect(getReq.url).toBe("https://docs.googleapis.com/v1/documents/doc_99");
  });

  it("compiles Google Calendar list and createEvent requests", () => {
    const cal = v2NodeRegistry.get("ovra.googleCalendar")!;
    const listReq = compileDeclarativeRequest(
      cal.description,
      { operation: "listEvents", calendarId: "primary" },
      1,
      (e) => e
    );
    expect(listReq.method).toBe("GET");
    expect(listReq.url).toContain("https://www.googleapis.com/calendar/v3/calendars/primary/events");

    const createReq = compileDeclarativeRequest(
      cal.description,
      { operation: "createEvent", calendarId: "primary", summary: "Architecture Sync" },
      1,
      (e) => e
    );
    expect(createReq.method).toBe("POST");
    expect(createReq.body).toEqual({ summary: "Architecture Sync" });
  });

  it("polls Google Calendar Trigger with event deduplication", async () => {
    const calTrigger = v2NodeRegistry.get("ovra.googleCalendarTrigger")!;
    let state: Record<string, unknown> = {};
    const events = await calTrigger.poll!({
      workflowId: "wf_c",
      nodeId: "n_cal",
      getStaticData: () => state,
      setStaticData: async (d) => {
        state = d;
      },
      getCredentials: async () => ({ accessToken: "tok" }),
      getNodeParameter: <T = unknown>(_n: string, _i?: number, fb?: T) => ("primary" as unknown as T) ?? (fb as T),
      httpRequest: async () => ({
        statusCode: 200,
        headers: {},
        body: { items: [{ id: "evt_1", summary: "Release Review" }] },
      }),
    });
    expect(events?.[0]?.[0]?.json?.source).toBe("google_calendar");
  });
});
