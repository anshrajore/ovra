import type { NodeDefinition } from "../types";

export const trelloNodeV2: NodeDefinition = {
  description: {
    displayName: "Trello",
    name: "ovra.trello",
    icon: "Kanban",
    group: ["app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "List board cards and create cards in Trello.",
    credentials: [{ name: "trelloApi", required: true }],
    requestDefaults: {
      baseURL: "https://api.trello.com/1",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "listCards",
        noDataExpression: true,
        options: [
          { name: "List Board Cards", value: "listCards", routing: { request: { method: "GET", url: "/boards/{{boardId}}/cards" } } },
          { name: "Create Card", value: "createCard", routing: { request: { method: "POST", url: "/cards" } } },
        ],
      },
      { displayName: "Board ID", name: "boardId", type: "string", default: "", displayOptions: { show: { operation: ["listCards"] } } },
      {
        displayName: "List ID",
        name: "idList",
        type: "string",
        default: "",
        displayOptions: { show: { operation: ["createCard"] } },
        routing: { send: { type: "query", property: "idList" } },
      },
      {
        displayName: "Card Name",
        name: "name",
        type: "string",
        default: "New Trello Card",
        displayOptions: { show: { operation: ["createCard"] } },
        routing: { send: { type: "query", property: "name" } },
      },
    ],
  },
};
