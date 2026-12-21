import type { NodeDefinition } from "../types";

export const boxNodeV2: NodeDefinition = {
  description: {
    displayName: "Box",
    name: "ovra.box",
    icon: "Folder",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Inspect folders and items via Box Content API 2.0.",
    credentials: [{ name: "boxOAuth2Api", required: true }],
    requestDefaults: {
      baseURL: "https://api.box.com/2.0",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listFolderItems",
        noDataExpression: true,
        options: [
          { name: "List Folder Items", value: "listFolderItems", routing: { request: { method: "GET", url: "/folders/{{folderId}}/items" } } },
        ],
      },
      { displayName: "Folder ID", name: "folderId", type: "string", default: "0" },
    ],
  },
};
