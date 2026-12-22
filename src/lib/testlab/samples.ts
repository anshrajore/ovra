import type { WorkflowDefinition } from "@/lib/types/workflow";

export interface TestLabSampleWorkflow {
  id: string;
  name: string;
  description: string;
  category: string;
  mockInput: Record<string, unknown>;
  workflow: WorkflowDefinition;
}

export const TESTLAB_SAMPLE_WORKFLOWS: TestLabSampleWorkflow[] = [
  {
    id: "sample-http-transform",
    name: "HTTP Request -> JSON Transform -> Output",
    description: "Fetches JSON from a controlled endpoint and normalizes fields via Edit Fields.",
    category: "API & Transform",
    mockInput: { userId: "usr_101", source: "testlab" },
    workflow: {
      id: "sample-http-transform",
      name: "HTTP Request -> JSON Transform",
      status: "draft",
      version: 1,
      workspaceId: "testlab",
      lastSavedAt: "2026-12-22T00:00:00.000Z",
      nodes: [
        { id: "n1", type: "ovra.webhook", label: "Webhook Trigger", config: {} },
        {
          id: "n2",
          type: "ovra.httpRequest",
          label: "Fetch User",
          config: { method: "GET", url: "https://api.example.com/users/101" },
        },
        {
          id: "n3",
          type: "ovra.editFields",
          label: "Normalize Output",
          config: { fields: [{ name: "processedBy", value: "ovra-testlab" }] },
        },
      ],
      edges: [
        { id: "e1", source: "n1", target: "n2" },
        { id: "e2", source: "n2", target: "n3" },
      ],
    },
  },
  {
    id: "sample-webhook-if",
    name: "Webhook -> Validation -> Conditional Routing",
    description: "Validates incoming payload score and routes matching items to true/false ports.",
    category: "Routing",
    mockInput: { score: 92, tier: "enterprise" },
    workflow: {
      id: "sample-webhook-if",
      name: "Webhook -> Conditional Routing",
      status: "draft",
      version: 1,
      workspaceId: "testlab",
      lastSavedAt: "2026-12-22T00:00:00.000Z",
      nodes: [
        { id: "n1", type: "ovra.webhook", label: "Webhook", config: {} },
        {
          id: "n2",
          type: "ovra.if",
          label: "Score >= 80",
          config: { field: "score", operator: "gte", value: 80 },
        },
        {
          id: "n3",
          type: "ovra.editFields",
          label: "Approve Tier",
          config: { fields: [{ name: "approved", value: true }] },
        },
      ],
      edges: [
        { id: "e1", source: "n1", target: "n2" },
        { id: "e2", source: "n2", target: "n3", sourceHandle: "true" },
      ],
    },
  },
  {
    id: "sample-schedule-process",
    name: "Schedule Trigger -> Filter -> Aggregate",
    description: "Runs on schedule, filters valid items, and aggregates summary metrics.",
    category: "Batch & Schedule",
    mockInput: { active: true, amount: 250 },
    workflow: {
      id: "sample-schedule-process",
      name: "Schedule -> Filter -> Aggregate",
      status: "draft",
      version: 1,
      workspaceId: "testlab",
      lastSavedAt: "2026-12-22T00:00:00.000Z",
      nodes: [
        { id: "n1", type: "ovra.scheduleTrigger", label: "Hourly Schedule", config: { cron: "0 * * * *" } },
        { id: "n2", type: "ovra.filter", label: "Active Only", config: { field: "active", operator: "eq", value: true } },
        { id: "n3", type: "ovra.aggregate", label: "Summarize", config: { operation: "count" } },
      ],
      edges: [
        { id: "e1", source: "n1", target: "n2" },
        { id: "e2", source: "n2", target: "n3" },
      ],
    },
  },
  {
    id: "sample-ai-structured",
    name: "AI Processing -> Structured Output -> Validation",
    description: "Runs AI Agent on incoming payload and validates output via IF Condition.",
    category: "AI Orchestration",
    mockInput: { ticket: "Payment webhook delayed by 15s" },
    workflow: {
      id: "sample-ai-structured",
      name: "AI -> Validation",
      status: "draft",
      version: 1,
      workspaceId: "testlab",
      lastSavedAt: "2026-12-22T00:00:00.000Z",
      nodes: [
        { id: "n1", type: "ovra.webhook", label: "Ticket Webhook", config: {} },
        {
          id: "n2",
          type: "ovra.aiAgent",
          label: "Triage Agent",
          config: { model: "gemini-2.5-flash", prompt: "Classify urgency: {{$json.ticket}}" },
        },
        { id: "n3", type: "ovra.editFields", label: "Tag Result", config: { fields: [{ name: "triaged", value: true }] } },
      ],
      edges: [
        { id: "e1", source: "n1", target: "n2" },
        { id: "e2", source: "n2", target: "n3" },
      ],
    },
  },
  {
    id: "sample-http-retry-error",
    name: "HTTP Request -> Retry -> Error Handling",
    description: "Exercises HTTP failure handling and Stop/Error terminal behavior.",
    category: "Resilience",
    mockInput: { targetUrl: "https://api.example.com/flaky" },
    workflow: {
      id: "sample-http-retry-error",
      name: "HTTP -> Error Handling",
      status: "draft",
      version: 1,
      workspaceId: "testlab",
      lastSavedAt: "2026-12-22T00:00:00.000Z",
      nodes: [
        { id: "n1", type: "ovra.webhook", label: "Trigger", config: {} },
        {
          id: "n2",
          type: "ovra.httpRequest",
          label: "Flaky Upstream",
          config: { method: "GET", url: "https://api.example.com/flaky" },
        },
        { id: "n3", type: "ovra.stopAndError", label: "Escalate Failure", config: { message: "Upstream error" } },
      ],
      edges: [
        { id: "e1", source: "n1", target: "n2" },
        { id: "e2", source: "n2", target: "n3", sourceHandle: "error" },
      ],
    },
  },
];
