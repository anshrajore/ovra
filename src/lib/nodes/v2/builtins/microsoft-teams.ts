import type { NodeDefinition } from "../types";

export const microsoftTeamsNodeV2: NodeDefinition = {
  description: {
    displayName: "Microsoft Teams",
    name: "ovra.microsoftTeams",
    icon: "MessageSquare",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List teams and send channel messages via Microsoft Graph.",
    credentials: [{ name: "microsoftOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://graph.microsoft.com/v1.0",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listJoinedTeams",
        noDataExpression: true,
        options: [
          { name: "List Joined Teams", value: "listJoinedTeams", routing: { request: { method: "GET", url: "/me/joinedTeams" } } },
          { name: "Send Channel Message", value: "sendMessage", routing: { request: { method: "POST", url: "/teams/{{teamId}}/channels/{{channelId}}/messages" } } },
        ],
      },
      { displayName: "Team ID", name: "teamId", type: "string", default: "", displayOptions: { show: { operation: ["sendMessage"] } } },
      { displayName: "Channel ID", name: "channelId", type: "string", default: "", displayOptions: { show: { operation: ["sendMessage"] } } },
      {
        displayName: "Body (JSON)",
        name: "body",
        type: "json",
        default: { content: "Update from OVRA" },
        displayOptions: { show: { operation: ["sendMessage"] } },
        routing: { send: { type: "body", property: "body" } },
      },
    ],
  },
};
