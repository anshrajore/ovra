import type { NodeDefinition } from "../types";

export const googleGroupsSettingsNodeV2: NodeDefinition = {
  description: {
    displayName: "Google Groups Settings",
    name: "ovra.googleGroupsSettings",
    icon: "Users",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Inspect and update Google Workspace Group permissions and moderation settings.",
    credentials: [{ name: "googleOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://www.googleapis.com/groups/v1/groups",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "getGroupSettings",
        noDataExpression: true,
        options: [
          {
            name: "Get Group Settings",
            value: "getGroupSettings",
            routing: { request: { method: "GET", url: "/{{groupUniqueId}}" } },
          },
          {
            name: "Update Group Settings",
            value: "updateGroupSettings",
            routing: { request: { method: "PATCH", url: "/{{groupUniqueId}}" } },
          },
        ],
      },
      {
        displayName: "Group Email",
        name: "groupUniqueId",
        type: "string",
        required: true,
        default: "",
      },
      {
        displayName: "Who Can Post Message",
        name: "whoCanPostMessage",
        type: "options",
        default: "ALL_MEMBERS_CAN_POST",
        displayOptions: { show: { operation: ["updateGroupSettings"] } },
        options: [
          { name: "All Members", value: "ALL_MEMBERS_CAN_POST" },
          { name: "All Managers", value: "ALL_MANAGERS_CAN_POST" },
          { name: "Anyone on the Web", value: "ANYONE_CAN_POST" },
        ],
        routing: { send: { type: "body", property: "whoCanPostMessage" } },
      },
    ],
  },
};
