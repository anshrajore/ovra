import type { NodeDefinition } from "../types";

export const googleContactsNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Contacts",
    name: "ovra.googleContacts",
    icon: "Users",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List, search, and create contacts in Google Contacts (People API).",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://people.googleapis.com/v1",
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
          {
            name: "List Contacts",
            value: "list",
            routing: {
              request: {
                method: "GET",
                url: "/people/me/connections",
                qs: { personFields: "names,emailAddresses,phoneNumbers" },
              },
            },
          },
          {
            name: "Search Contacts",
            value: "search",
            routing: {
              request: {
                method: "GET",
                url: "/people:searchContacts",
                qs: { readMask: "names,emailAddresses,phoneNumbers" },
              },
            },
          },
          {
            name: "Create Contact",
            value: "create",
            routing: { request: { method: "POST", url: "/people:createContact" } },
          },
        ],
      },
      {
        displayName: "Query",
        name: "query",
        type: "string",
        default: "",
        displayOptions: { show: { operation: ["search"] } },
        routing: { send: { type: "query", property: "query" } },
      },
      {
        displayName: "Names",
        name: "names",
        type: "json",
        default: [{ givenName: "Aarav", familyName: "Sharma" }],
        displayOptions: { show: { operation: ["create"] } },
        routing: { send: { type: "body", property: "names" } },
      },
    ],
  },
};

export const googleFormsNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Forms",
    name: "ovra.googleForms",
    icon: "ClipboardList",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Fetch Google Form schemas and list form responses.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://forms.googleapis.com/v1",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listResponses",
        noDataExpression: true,
        options: [
          {
            name: "Get Form",
            value: "getForm",
            routing: { request: { method: "GET", url: "/forms/{{formId}}" } },
          },
          {
            name: "List Responses",
            value: "listResponses",
            routing: { request: { method: "GET", url: "/forms/{{formId}}/responses" } },
          },
        ],
      },
      { displayName: "Form ID", name: "formId", type: "string", required: true, default: "" },
    ],
  },
};

export const googleTasksNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Tasks",
    name: "ovra.googleTasks",
    icon: "CheckSquare",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List task lists, list tasks, and create tasks in Google Tasks.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://tasks.googleapis.com/tasks/v1",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listTasks",
        noDataExpression: true,
        options: [
          {
            name: "List Task Lists",
            value: "listTaskLists",
            routing: { request: { method: "GET", url: "/users/@me/lists" } },
          },
          {
            name: "List Tasks",
            value: "listTasks",
            routing: { request: { method: "GET", url: "/lists/{{taskListId}}/tasks" } },
          },
          {
            name: "Create Task",
            value: "createTask",
            routing: { request: { method: "POST", url: "/lists/{{taskListId}}/tasks" } },
          },
        ],
      },
      { displayName: "Task List ID", name: "taskListId", type: "string", default: "@default", required: true },
      {
        displayName: "Title",
        name: "title",
        type: "string",
        default: "Follow up on workflow",
        displayOptions: { show: { operation: ["createTask"] } },
        routing: { send: { type: "body", property: "title" } },
      },
    ],
  },
};

export const googleMeetNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Meet",
    name: "ovra.googleMeet",
    icon: "Video",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Create and inspect Google Meet spaces via the Meet REST API.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://meet.googleapis.com/v2",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "createSpace",
        noDataExpression: true,
        options: [
          {
            name: "Create Meeting Space",
            value: "createSpace",
            routing: { request: { method: "POST", url: "/spaces" } },
          },
          {
            name: "Get Meeting Space",
            value: "getSpace",
            routing: { request: { method: "GET", url: "/spaces/{{spaceName}}" } },
          },
        ],
      },
      {
        displayName: "Space Name / Code",
        name: "spaceName",
        type: "string",
        default: "",
        displayOptions: { show: { operation: ["getSpace"] } },
      },
    ],
  },
};

export const googleSlidesNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Slides",
    name: "ovra.googleSlides",
    icon: "Presentation",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Create and fetch Google Slides presentations.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://slides.googleapis.com/v1",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "createPresentation",
        noDataExpression: true,
        options: [
          {
            name: "Get Presentation",
            value: "getPresentation",
            routing: { request: { method: "GET", url: "/presentations/{{presentationId}}" } },
          },
          {
            name: "Create Presentation",
            value: "createPresentation",
            routing: { request: { method: "POST", url: "/presentations" } },
          },
        ],
      },
      {
        displayName: "Presentation ID",
        name: "presentationId",
        type: "string",
        default: "",
        displayOptions: { show: { operation: ["getPresentation"] } },
      },
      {
        displayName: "Title",
        name: "title",
        type: "string",
        default: "OVRA Deck",
        displayOptions: { show: { operation: ["createPresentation"] } },
        routing: { send: { type: "body", property: "title" } },
      },
    ],
  },
};
