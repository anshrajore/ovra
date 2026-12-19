import type { INodeExecutionData, IPollContext, NodeDefinition } from "../types";

export const googleChatNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Chat",
    name: "ovra.googleChat",
    icon: "MessageSquare",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List spaces and post messages in Google Chat.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://chat.googleapis.com/v1",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "sendMessage",
        noDataExpression: true,
        options: [
          {
            name: "List Spaces",
            value: "listSpaces",
            routing: { request: { method: "GET", url: "/spaces" } },
          },
          {
            name: "Send Message",
            value: "sendMessage",
            routing: { request: { method: "POST", url: "/{{spaceName}}/messages" } },
          },
        ],
      },
      {
        displayName: "Space Name (e.g. spaces/AAAA)",
        name: "spaceName",
        type: "string",
        default: "spaces/",
        displayOptions: { show: { operation: ["sendMessage"] } },
      },
      {
        displayName: "Text",
        name: "text",
        type: "string",
        default: "Update from OVRA workflow",
        displayOptions: { show: { operation: ["sendMessage"] } },
        routing: { send: { type: "body", property: "text" } },
      },
    ],
  },
};

export const googleAdminDirectoryNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Admin Directory",
    name: "ovra.googleAdminDirectory",
    icon: "Shield",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List users and groups in Google Workspace Admin Directory.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://admin.googleapis.com/admin/directory/v1",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listUsers",
        noDataExpression: true,
        options: [
          {
            name: "List Users",
            value: "listUsers",
            routing: { request: { method: "GET", url: "/users", qs: { customer: "my_customer" } } },
          },
          {
            name: "List Groups",
            value: "listGroups",
            routing: { request: { method: "GET", url: "/groups", qs: { customer: "my_customer" } } },
          },
        ],
      },
      {
        displayName: "Max Results",
        name: "maxResults",
        type: "number",
        default: 50,
        routing: { send: { type: "query", property: "maxResults" } },
      },
    ],
  },
};

export const googleKeepNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Keep",
    name: "ovra.googleKeep",
    icon: "StickyNote",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List and create notes in Google Keep (Enterprise Workspace API).",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://keep.googleapis.com/v1",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listNotes",
        noDataExpression: true,
        options: [
          { name: "List Notes", value: "listNotes", routing: { request: { method: "GET", url: "/notes" } } },
          { name: "Create Note", value: "createNote", routing: { request: { method: "POST", url: "/notes" } } },
        ],
      },
      {
        displayName: "Title",
        name: "title",
        type: "string",
        default: "OVRA Note",
        displayOptions: { show: { operation: ["createNote"] } },
        routing: { send: { type: "body", property: "title" } },
      },
    ],
  },
};

export const googleClassroomNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Classroom",
    name: "ovra.googleClassroom",
    icon: "GraduationCap",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List courses and coursework in Google Classroom.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://classroom.googleapis.com/v1",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listCourses",
        noDataExpression: true,
        options: [
          { name: "List Courses", value: "listCourses", routing: { request: { method: "GET", url: "/courses" } } },
          {
            name: "List CourseWork",
            value: "listCourseWork",
            routing: { request: { method: "GET", url: "/courses/{{courseId}}/courseWork" } },
          },
        ],
      },
      {
        displayName: "Course ID",
        name: "courseId",
        type: "string",
        default: "",
        displayOptions: { show: { operation: ["listCourseWork"] } },
      },
    ],
  },
};

export const gmailTriggerNodeV2: NodeDefinition = {
  description: {
    displayName: "Gmail Trigger",
    name: "ovra.gmailTrigger",
    icon: "Mail",
    group: ["trigger"],
    version: 1,
    subtitle: "Poll new Gmail messages",
    description: "Polls Gmail inbox using a persistent history cursor and emits new messages.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    inputs: [],
    outputs: ["main"],
    properties: [
      { displayName: "Search Query", name: "q", type: "string", default: "is:unread" },
      { displayName: "Max Results", name: "maxResults", type: "number", default: 10 },
    ],
  },
  async poll(ctx: IPollContext): Promise<INodeExecutionData[][] | null> {
    const state = ctx.getStaticData();
    const seen = new Set<string>(Array.isArray(state.seenIds) ? (state.seenIds as string[]) : []);
    const q = ctx.getNodeParameter<string>("q", 0, "is:unread");
    const maxResults = ctx.getNodeParameter<number>("maxResults", 0, 10);
    const cred = await ctx.getCredentials("googleOAuth2Api");
    const res = await ctx.httpRequest({
      method: "GET",
      url: `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${encodeURIComponent(q)}&maxResults=${maxResults}`,
      headers: { Authorization: `Bearer ${cred.accessToken || cred.access_token || ""}` },
    });
    const messages = ((res.body as any)?.messages || []) as Array<{ id: string; threadId: string }>;
    const fresh = messages.filter((m) => !seen.has(m.id));
    if (fresh.length === 0) return null;
    await ctx.setStaticData({ seenIds: [...Array.from(seen), ...fresh.map((m) => m.id)].slice(-200) });
    return [fresh.map((m, i) => ({ json: { ...m, source: "gmail" }, pairedItem: { item: i } }))];
  },
};

export const googleDriveTriggerNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Drive Trigger",
    name: "ovra.googleDriveTrigger",
    icon: "HardDrive",
    group: ["trigger"],
    version: 1,
    subtitle: "Poll new Drive files",
    description: "Polls Google Drive for newly created or modified files.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    inputs: [],
    outputs: ["main"],
    properties: [
      { displayName: "Folder Query", name: "q", type: "string", default: "trashed = false" },
    ],
  },
  async poll(ctx: IPollContext): Promise<INodeExecutionData[][] | null> {
    const state = ctx.getStaticData();
    const seen = new Set<string>(Array.isArray(state.seenIds) ? (state.seenIds as string[]) : []);
    const q = ctx.getNodeParameter<string>("q", 0, "trashed = false");
    const cred = await ctx.getCredentials("googleOAuth2Api");
    const res = await ctx.httpRequest({
      method: "GET",
      url: `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&orderBy=modifiedTime%20desc&pageSize=20`,
      headers: { Authorization: `Bearer ${cred.accessToken || cred.access_token || ""}` },
    });
    const files = ((res.body as any)?.files || []) as Array<{ id: string; name: string }>;
    const fresh = files.filter((f) => !seen.has(f.id));
    if (fresh.length === 0) return null;
    await ctx.setStaticData({ seenIds: [...Array.from(seen), ...fresh.map((f) => f.id)].slice(-200) });
    return [fresh.map((f, i) => ({ json: { ...f, source: "google_drive" }, pairedItem: { item: i } }))];
  },
};

export const googleSheetsTriggerNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Sheets Trigger",
    name: "ovra.googleSheetsTrigger",
    icon: "Table",
    group: ["trigger"],
    version: 1,
    subtitle: "Poll new spreadsheet rows",
    description: "Polls a Google Sheet range and emits newly appended rows.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    inputs: [],
    outputs: ["main"],
    properties: [
      { displayName: "Spreadsheet ID", name: "spreadsheetId", type: "string", required: true, default: "" },
      { displayName: "Range", name: "range", type: "string", required: true, default: "Sheet1!A1:Z500" },
    ],
  },
  async poll(ctx: IPollContext): Promise<INodeExecutionData[][] | null> {
    const state = ctx.getStaticData();
    const lastRowCount = typeof state.lastRowCount === "number" ? state.lastRowCount : 0;
    const spreadsheetId = ctx.getNodeParameter<string>("spreadsheetId", 0, "");
    const range = ctx.getNodeParameter<string>("range", 0, "Sheet1!A1:Z500");
    const cred = await ctx.getCredentials("googleOAuth2Api");
    const res = await ctx.httpRequest({
      method: "GET",
      url: `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
      headers: { Authorization: `Bearer ${cred.accessToken || cred.access_token || ""}` },
    });
    const rows = ((res.body as any)?.values || []) as unknown[][];
    if (rows.length <= lastRowCount) return null;
    const freshRows = rows.slice(lastRowCount);
    await ctx.setStaticData({ lastRowCount: rows.length });
    return [freshRows.map((row, i) => ({ json: { row, rowIndex: lastRowCount + i }, pairedItem: { item: i } }))];
  },
};

export const googleCalendarTriggerNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Calendar Trigger",
    name: "ovra.googleCalendarTrigger",
    icon: "Calendar",
    group: ["trigger"],
    version: 1,
    subtitle: "Poll upcoming calendar events",
    description: "Polls Google Calendar for newly added events.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    inputs: [],
    outputs: ["main"],
    properties: [
      { displayName: "Calendar ID", name: "calendarId", type: "string", default: "primary" },
    ],
  },
  async poll(ctx: IPollContext): Promise<INodeExecutionData[][] | null> {
    const state = ctx.getStaticData();
    const seen = new Set<string>(Array.isArray(state.seenIds) ? (state.seenIds as string[]) : []);
    const calendarId = ctx.getNodeParameter<string>("calendarId", 0, "primary");
    const cred = await ctx.getCredentials("googleOAuth2Api");
    const timeMin = new Date().toISOString();
    const res = await ctx.httpRequest({
      method: "GET",
      url: `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events?timeMin=${encodeURIComponent(timeMin)}&singleEvents=true&maxResults=20`,
      headers: { Authorization: `Bearer ${cred.accessToken || cred.access_token || ""}` },
    });
    const events = ((res.body as any)?.items || []) as Array<{ id: string; summary?: string }>;
    const fresh = events.filter((e) => !seen.has(e.id));
    if (fresh.length === 0) return null;
    await ctx.setStaticData({ seenIds: [...Array.from(seen), ...fresh.map((e) => e.id)].slice(-200) });
    return [fresh.map((e, i) => ({ json: { ...e, source: "google_calendar" }, pairedItem: { item: i } }))];
  },
};
