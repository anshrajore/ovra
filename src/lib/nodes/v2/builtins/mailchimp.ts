import type { NodeDefinition } from "../types";

export const mailchimpNodeV2: NodeDefinition = {
  description: {
    displayName: "Mailchimp",
    name: "ovra.mailchimp",
    icon: "Mail",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List audiences and subscribe members in Mailchimp.",
    credentials: [{ name: "mailchimpApi", required: true }],
    requestDefaults: {
      baseURL: "https://{{dc}}.api.mailchimp.com/3.0",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listAudiences",
        noDataExpression: true,
        options: [
          { name: "List Audiences", value: "listAudiences", routing: { request: { method: "GET", url: "/lists" } } },
          { name: "Add Member", value: "addMember", routing: { request: { method: "POST", url: "/lists/{{listId}}/members" } } },
        ],
      },
      { displayName: "Datacenter (e.g. us21)", name: "dc", type: "string", required: true, default: "us21" },
      { displayName: "Audience ID", name: "listId", type: "string", default: "", displayOptions: { show: { operation: ["addMember"] } } },
      {
        displayName: "Email Address",
        name: "email_address",
        type: "string",
        default: "",
        displayOptions: { show: { operation: ["addMember"] } },
        routing: { send: { type: "body", property: "email_address" } },
      },
    ],
  },
};
