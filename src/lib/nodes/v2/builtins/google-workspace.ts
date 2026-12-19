import type { NodeDefinition } from "../types";

export const gmailNodeV2: NodeDefinition = {
  description: {
    displayName: "Gmail",
    name: "ovra.gmail",
    icon: "Mail",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Send and read emails via Gmail REST API.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://gmail.googleapis.com/gmail/v1",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Resource",
        name: "resource",
        type: "options",
        default: "message",
        noDataExpression: true,
        options: [{ name: "Message", value: "message" }],
      },
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "list",
        noDataExpression: true,
        displayOptions: { show: { resource: ["message"] } },
        options: [
          {
            name: "List Messages",
            value: "list",
            routing: { request: { method: "GET", url: "/users/me/messages" } },
          },
          {
            name: "Send Raw Message",
            value: "send",
            routing: { request: { method: "POST", url: "/users/me/messages/send" } },
          },
        ],
      },
      {
        displayName: "Search Query",
        name: "q",
        type: "string",
        default: "",
        displayOptions: { show: { operation: ["list"] } },
        routing: { send: { type: "query", property: "q" } },
      },
      {
        displayName: "Base64url Raw MIME",
        name: "raw",
        type: "string",
        required: true,
        default: "",
        displayOptions: { show: { operation: ["send"] } },
        routing: { send: { type: "body", property: "raw" } },
      },
    ],
  },
};

export const googleSheetsNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Sheets",
    name: "ovra.googleSheets",
    icon: "Table",
    group: ["app"],
    version: [1, 2],
    defaultVersion: 2,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Read, append, and update rows in Google Sheets.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://sheets.googleapis.com/v4",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Resource",
        name: "resource",
        type: "options",
        default: "sheet",
        noDataExpression: true,
        options: [{ name: "Sheet Rows", value: "sheet" }],
      },
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "read",
        noDataExpression: true,
        options: [
          {
            name: "Read Rows",
            value: "read",
            routing: { request: { method: "GET", url: "/spreadsheets/{{spreadsheetId}}/values/{{range}}" } },
          },
          {
            name: "Append Row",
            value: "append",
            routing: {
              request: {
                method: "POST",
                url: "/spreadsheets/{{spreadsheetId}}/values/{{range}}:append",
                qs: { valueInputOption: "USER_ENTERED" },
              },
            },
          },
          {
            name: "Update Row",
            value: "update",
            routing: {
              request: {
                method: "PUT",
                url: "/spreadsheets/{{spreadsheetId}}/values/{{range}}",
                qs: { valueInputOption: "USER_ENTERED" },
              },
            },
          },
          {
            name: "Clear Rows",
            value: "clear",
            routing: {
              request: {
                method: "POST",
                url: "/spreadsheets/{{spreadsheetId}}/values/{{range}}:clear",
              },
            },
          },
          {
            name: "Get Spreadsheet Metadata",
            value: "getMetadata",
            routing: {
              request: {
                method: "GET",
                url: "/spreadsheets/{{spreadsheetId}}",
              },
            },
          },
        ],
      },
      { displayName: "Spreadsheet ID", name: "spreadsheetId", type: "string", required: true, default: "" },
      { displayName: "Range", name: "range", type: "string", required: true, default: "Sheet1!A1:Z100" },
      {
        displayName: "Values (2D Array)",
        name: "values",
        type: "json",
        default: [],
        displayOptions: { show: { operation: ["append", "update"] } },
        routing: { send: { type: "body", property: "values" } },
      },
    ],
  },
};

export const googleDriveNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Drive",
    name: "ovra.googleDrive",
    icon: "HardDrive",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List and create files/folders in Google Drive.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://www.googleapis.com/drive/v3",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "list",
        noDataExpression: true,
        options: [
          { name: "List Files", value: "list", routing: { request: { method: "GET", url: "/files" } } },
          { name: "Create File Metadata", value: "create", routing: { request: { method: "POST", url: "/files" } } },
        ],
      },
      {
        displayName: "Query",
        name: "q",
        type: "string",
        default: "trashed = false",
        displayOptions: { show: { operation: ["list"] } },
        routing: { send: { type: "query", property: "q" } },
      },
      {
        displayName: "File Name",
        name: "name",
        type: "string",
        default: "Untitled",
        displayOptions: { show: { operation: ["create"] } },
        routing: { send: { type: "body", property: "name" } },
      },
    ],
  },
};

export const googleDocsNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Docs",
    name: "ovra.googleDocs",
    icon: "FileText",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Create and fetch Google Docs documents.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://docs.googleapis.com/v1",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "get",
        noDataExpression: true,
        options: [
          { name: "Get Document", value: "get", routing: { request: { method: "GET", url: "/documents/{{documentId}}" } } },
          { name: "Create Document", value: "create", routing: { request: { method: "POST", url: "/documents" } } },
        ],
      },
      {
        displayName: "Document ID",
        name: "documentId",
        type: "string",
        default: "",
        displayOptions: { show: { operation: ["get"] } },
      },
      {
        displayName: "Title",
        name: "title",
        type: "string",
        default: "OVRA Generated Document",
        displayOptions: { show: { operation: ["create"] } },
        routing: { send: { type: "body", property: "title" } },
      },
    ],
  },
};

export const googleCalendarNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Calendar",
    name: "ovra.googleCalendar",
    icon: "Calendar",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List and create Google Calendar events.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://www.googleapis.com/calendar/v3",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listEvents",
        noDataExpression: true,
        options: [
          {
            name: "List Events",
            value: "listEvents",
            routing: { request: { method: "GET", url: "/calendars/{{calendarId}}/events" } },
          },
          {
            name: "Create Event",
            value: "createEvent",
            routing: { request: { method: "POST", url: "/calendars/{{calendarId}}/events" } },
          },
        ],
      },
      { displayName: "Calendar ID", name: "calendarId", type: "string", default: "primary", required: true },
      {
        displayName: "Summary",
        name: "summary",
        type: "string",
        default: "OVRA Sync",
        displayOptions: { show: { operation: ["createEvent"] } },
        routing: { send: { type: "body", property: "summary" } },
      },
    ],
  },
};
