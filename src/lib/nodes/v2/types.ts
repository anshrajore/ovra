export interface IPairedItemData {
  item: number;
  input?: number;
  sourceOverwrite?: {
    previousNode: string;
    previousNodeOutput?: number;
    previousNodeRun?: number;
  };
}

export interface IBinaryRef {
  storageKey: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  sha256: string;
}

export interface INodeExecutionData {
  json: Record<string, unknown>;
  binaryRef?: Record<string, IBinaryRef>;
  pairedItem?: IPairedItemData | IPairedItemData[];
  error?: {
    message: string;
    code?: string;
    httpCode?: number;
  };
}

export type NodeGroup = "trigger" | "transform" | "flow" | "ai" | "app" | "india";

export interface INodeCredentialRequirement {
  name: string;
  required?: boolean;
  displayOptions?: IDisplayOptions;
}

export interface IDisplayOptions {
  show?: Record<string, Array<string | number | boolean>>;
  hide?: Record<string, Array<string | number | boolean>>;
  "@version"?: number[];
  "@feature"?: string[];
}

export interface IRoutingRequest {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  url?: string;
  headers?: Record<string, string>;
  qs?: Record<string, string | number | boolean>;
  body?: unknown;
}

export interface INodePropertyOption {
  name: string;
  value: string | number | boolean;
  description?: string;
  action?: string;
  routing?: {
    request?: IRoutingRequest;
  };
}

export interface INodeProperty {
  displayName: string;
  name: string;
  type: "string" | "number" | "boolean" | "options" | "json" | "collection" | "credentials";
  default?: unknown;
  required?: boolean;
  description?: string;
  placeholder?: string;
  noDataExpression?: boolean;
  displayOptions?: IDisplayOptions;
  options?: INodePropertyOption[];
  routing?: {
    request?: IRoutingRequest;
    send?: {
      type?: "query" | "body" | "header";
      property?: string;
    };
  };
}

export interface IRequestDefaults {
  baseURL?: string;
  headers?: Record<string, string>;
}

export interface INodeTypeDescription {
  displayName: string;
  name: string;
  icon: string;
  group: NodeGroup[];
  version: number | number[];
  defaultVersion?: number;
  subtitle?: string;
  description: string;
  usableAsTool?: boolean;
  credentials?: INodeCredentialRequirement[];
  requestDefaults?: IRequestDefaults;
  inputs: string[];
  outputs: string[];
  properties: INodeProperty[];
  features?: string[];
}

export interface INodeExecutionContext {
  executionId: string;
  workflowId: string;
  workspaceId: string;
  nodeId: string;
  nodeVersion: number;
  mode: "manual" | "trigger" | "webhook" | "internal";
  signal: AbortSignal;
  getInputData(inputIndex?: number): INodeExecutionData[];
  getNodeParameter<T = unknown>(parameterName: string, itemIndex?: number, fallback?: T): T;
  getCredentials(name: string): Promise<Record<string, string>>;
  evaluateExpression(expression: string, itemIndex?: number): unknown;
  httpRequest(request: IRoutingRequest & { url: string }): Promise<{
    statusCode: number;
    headers: Record<string, string>;
    body: unknown;
  }>;
  isNodeFeatureEnabled(feature: string): boolean;
  logger: {
    info(msg: string, meta?: Record<string, unknown>): void;
    warn(msg: string, meta?: Record<string, unknown>): void;
    error(msg: string, meta?: Record<string, unknown>): void;
  };
}

export interface IWebhookContext extends INodeExecutionContext {
  request: {
    method: string;
    headers: Record<string, string>;
    query: Record<string, string>;
    body: unknown;
    rawBody: string;
  };
  isTestWebhook: boolean;
}

export interface IPollContext extends INodeExecutionContext {
  getStaticData(): Record<string, unknown>;
  setStaticData(data: Record<string, unknown>): Promise<void>;
}

export interface NodeDefinition {
  description: INodeTypeDescription;
  execute?: (ctx: INodeExecutionContext) => Promise<INodeExecutionData[][]>;
  webhook?: (ctx: IWebhookContext) => Promise<{
    workflowData?: INodeExecutionData[][];
    webhookResponse?: { status: number; body: unknown };
  }>;
  poll?: (ctx: IPollContext) => Promise<INodeExecutionData[][] | null>;
  migrateParams?: (
    fromVersion: number,
    toVersion: number,
    params: Record<string, unknown>
  ) => Record<string, unknown>;
}
