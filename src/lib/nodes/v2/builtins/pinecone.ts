import type { NodeDefinition } from "../types";

export const pineconeNodeV2: NodeDefinition = {
  description: {
    displayName: "Pinecone",
    name: "ovra.pinecone",
    icon: "Database",
    group: ["ai", "app"],
    version: 1,
    usableAsTool: true,
    subtitle: "={{$parameter.operation}}",
    description: "Query and upsert vector embeddings in Pinecone.",
    credentials: [{ name: "pineconeApi", required: true }],
    requestDefaults: {
      baseURL: "https://{{indexHost}}",
      headers: { "Content-Type": "application/json" },
    },
    inputs: ["main"],
    outputs: ["main"],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        default: "query",
        noDataExpression: true,
        options: [
          { name: "Query Vectors", value: "query", routing: { request: { method: "POST", url: "/query" } } },
          { name: "Upsert Vectors", value: "upsert", routing: { request: { method: "POST", url: "/vectors/upsert" } } },
        ],
      },
      { displayName: "Index Host", name: "indexHost", type: "string", required: true, default: "" },
      {
        displayName: "Top K",
        name: "topK",
        type: "number",
        default: 5,
        displayOptions: { show: { operation: ["query"] } },
        routing: { send: { type: "body", property: "topK" } },
      },
      {
        displayName: "Vector (JSON Array)",
        name: "vector",
        type: "json",
        default: [],
        displayOptions: { show: { operation: ["query"] } },
        routing: { send: { type: "body", property: "vector" } },
      },
    ],
  },
};
