import { z } from "zod";

export const DisplayOptionsSchema = z.object({
  show: z.record(z.string(), z.array(z.union([z.string(), z.number(), z.boolean()]))).optional(),
  hide: z.record(z.string(), z.array(z.union([z.string(), z.number(), z.boolean()]))).optional(),
  "@version": z.array(z.number().int().positive()).optional(),
  "@feature": z.array(z.string().min(1)).optional(),
});

export const RoutingRequestSchema = z.object({
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]).optional(),
  url: z.string().optional(),
  headers: z.record(z.string(), z.string()).optional(),
  qs: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  body: z.unknown().optional(),
});

export const NodePropertyOptionSchema = z.object({
  name: z.string().min(1),
  value: z.union([z.string(), z.number(), z.boolean()]),
  description: z.string().optional(),
  action: z.string().optional(),
  routing: z
    .object({
      request: RoutingRequestSchema.optional(),
    })
    .optional(),
});

export const NodePropertySchema = z.object({
  displayName: z.string().min(1),
  name: z.string().min(1),
  type: z.enum(["string", "number", "boolean", "options", "json", "collection", "credentials"]),
  default: z.unknown().optional(),
  required: z.boolean().optional(),
  description: z.string().optional(),
  placeholder: z.string().optional(),
  noDataExpression: z.boolean().optional(),
  displayOptions: DisplayOptionsSchema.optional(),
  options: z.array(NodePropertyOptionSchema).optional(),
  routing: z
    .object({
      request: RoutingRequestSchema.optional(),
      send: z
        .object({
          type: z.enum(["query", "body", "header"]).optional(),
          property: z.string().optional(),
        })
        .optional(),
    })
    .optional(),
});

export const NodeCredentialRequirementSchema = z.object({
  name: z.string().min(1),
  required: z.boolean().optional(),
  displayOptions: DisplayOptionsSchema.optional(),
});

export const NodeTypeDescriptionSchema = z.object({
  displayName: z.string().min(1),
  name: z.string().regex(/^[a-zA-Z0-9._-]+$/, "Node name must be alphanumeric/dot/hyphen"),
  icon: z.string().min(1),
  group: z.array(z.enum(["trigger", "transform", "flow", "ai", "app", "india"])).min(1),
  version: z.union([z.number().int().positive(), z.array(z.number().int().positive()).min(1)]),
  defaultVersion: z.number().int().positive().optional(),
  subtitle: z.string().optional(),
  description: z.string().min(1),
  usableAsTool: z.boolean().optional(),
  credentials: z.array(NodeCredentialRequirementSchema).optional(),
  requestDefaults: z
    .object({
      baseURL: z.string().url().optional(),
      headers: z.record(z.string(), z.string()).optional(),
    })
    .optional(),
  inputs: z.array(z.string()),
  outputs: z.array(z.string()).min(1),
  properties: z.array(NodePropertySchema),
  features: z.array(z.string()).optional(),
});

export const NodeDefinitionSchema = z
  .object({
    description: NodeTypeDescriptionSchema,
    execute: z.function().optional(),
    webhook: z.function().optional(),
    poll: z.function().optional(),
    migrateParams: z.function().optional(),
  })
  .refine(
    (def) =>
      Boolean(def.execute) ||
      Boolean(def.webhook) ||
      Boolean(def.poll) ||
      Boolean(def.description.requestDefaults?.baseURL),
    {
      message:
        "NodeDefinition must implement execute/webhook/poll or provide declarative requestDefaults.baseURL",
    }
  );
