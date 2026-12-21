import type { NodeDefinition } from "../types";

export const dropboxNodeV2: NodeDefinition = {
  description: {
    displayName: "Dropbox",
    name: "ovra.dropbox",
    icon: "HardDrive",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List folders and create folders via Dropbox API v2.",
    credentials: [{ name: "dropboxOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://api.dropboxapi.com/2",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listFolder",
        noDataExpression: true,
        options: [
          { name: "List Folder", value: "listFolder", routing: { request: { method: "POST", url: "/files/list_folder" } } },
          { name: "Create Folder", value: "createFolder", routing: { request: { method: "POST", url: "/files/create_folder_v2" } } },
        ],
      },
      {
        displayName: "Path",
        name: "path",
        type: "string",
        default: "",
        routing: { send: { type: "body", property: "path" } },
      },
    ],
  },
};
