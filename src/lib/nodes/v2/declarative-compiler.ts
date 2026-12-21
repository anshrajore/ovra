import type {
  INodeExecutionContext,
  INodeExecutionData,
  INodeTypeDescription,
  IRoutingRequest,
} from "./types";
import { getVisibleProperties } from "./versioning";

export interface CompiledHttpRequest {
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  url: string;
  headers: Record<string, string>;
  body?: unknown;
}

function resolveValue(
  raw: unknown,
  noDataExpression: boolean | undefined,
  evaluateExpression: (expr: string) => unknown
): unknown {
  if (noDataExpression || typeof raw !== "string") return raw;
  if (raw.includes("{{") && raw.includes("}}")) {
    return evaluateExpression(raw);
  }
  return raw;
}

export function compileDeclarativeRequest(
  description: INodeTypeDescription,
  params: Record<string, unknown>,
  nodeVersion: number,
  evaluateExpression: (expr: string) => unknown
): CompiledHttpRequest {
  const baseURL = (description.requestDefaults?.baseURL || "").replace(/\/+$/, "");
  const headers: Record<string, string> = {
    ...(description.requestDefaults?.headers || {}),
  };
  const qs: Record<string, string | number | boolean> = {};
  let method: CompiledHttpRequest["method"] = "GET";
  let pathOrUrl = "";
  let bodyObj: Record<string, unknown> | undefined;
  let explicitBody: unknown;

  const visibleProps = getVisibleProperties(description, params, nodeVersion);

  const applyRouting = (routing?: IRoutingRequest) => {
    if (!routing) return;
    if (routing.method) method = routing.method;
    if (routing.url) pathOrUrl = routing.url;
    if (routing.headers) Object.assign(headers, routing.headers);
    if (routing.qs) Object.assign(qs, routing.qs);
    if (routing.body !== undefined) explicitBody = routing.body;
  };

  for (const prop of visibleProps) {
    const rawVal = params[prop.name] ?? prop.default;
    const val = resolveValue(rawVal, prop.noDataExpression, evaluateExpression);

    // 1. Apply option-level routing (resource / operation)
    if (prop.options) {
      const matchedOpt = prop.options.find((opt) => opt.value === val);
      if (matchedOpt?.routing?.request) {
        applyRouting(matchedOpt.routing.request);
      }
    }

    // 2. Apply property-level routing
    if (prop.routing?.request) {
      applyRouting(prop.routing.request);
    }

    // 3. Apply property-level send mapping
    if (prop.routing?.send && val !== undefined && val !== "") {
      const targetProp = prop.routing.send.property || prop.name;
      if (prop.routing.send.type === "query") {
        qs[targetProp] = val as string | number | boolean;
      } else if (prop.routing.send.type === "header") {
        headers[targetProp] = String(val);
      } else if (prop.routing.send.type === "body") {
        if (!bodyObj) bodyObj = {};
        bodyObj[targetProp] = val;
      }
    }
  }

  const interpolateBase = (raw: string) =>
    raw.replace(/\{\{\s*([^}]+)\s*\}\}/g, (_, key) => {
      const cleanKey = key.trim();
      if (params[cleanKey] !== undefined) return String(params[cleanKey]).replace(/[^a-zA-Z0-9.-]/g, "");
      return String(evaluateExpression(`{{${cleanKey}}}`) ?? "");
    });

  // Interpolate path placeholders like {{spreadsheetId}} or {{$parameter.id}}
  const resolvedPath = pathOrUrl.replace(/\{\{\s*([^}]+)\s*\}\}/g, (_, key) => {
    const cleanKey = key.trim();
    if (params[cleanKey] !== undefined) return encodeURIComponent(String(params[cleanKey]));
    return String(evaluateExpression(`{{${cleanKey}}}`) ?? "");
  });

  const resolvedBaseURL = interpolateBase(baseURL);
  const fullUrl =
    resolvedPath.startsWith("http://") || resolvedPath.startsWith("https://")
      ? resolvedPath
      : `${resolvedBaseURL}${resolvedPath.startsWith("/") ? "" : "/"}${resolvedPath}`;

  const urlObj = new URL(fullUrl);
  for (const [k, v] of Object.entries(qs)) {
    if (v !== undefined && v !== "") {
      urlObj.searchParams.set(k, String(v));
    }
  }

  return {
    method,
    url: urlObj.toString(),
    headers,
    body: explicitBody !== undefined ? explicitBody : bodyObj,
  };
}

export async function executeDeclarativeNode(
  description: INodeTypeDescription,
  ctx: INodeExecutionContext
): Promise<INodeExecutionData[][]> {
  const inputItems = ctx.getInputData();
  const items = inputItems.length > 0 ? inputItems : [{ json: {} }];
  const output: INodeExecutionData[] = [];

  for (let i = 0; i < items.length; i++) {
    const params: Record<string, unknown> = {};
    for (const prop of description.properties) {
      params[prop.name] = ctx.getNodeParameter(prop.name, i, prop.default);
    }

    const compiled = compileDeclarativeRequest(
      description,
      params,
      ctx.nodeVersion,
      (expr) => ctx.evaluateExpression(expr, i)
    );

    // Inject credential auth headers if declared
    if (description.credentials && description.credentials.length > 0) {
      for (const credReq of description.credentials) {
        try {
          const cred = await ctx.getCredentials(credReq.name);
          if (cred.accessToken || cred.access_token) {
            compiled.headers["Authorization"] = `Bearer ${cred.accessToken || cred.access_token}`;
          } else if (cred.apiKey && cred.apiSecret) {
            const basic = Buffer.from(`${cred.apiKey}:${cred.apiSecret}`).toString("base64");
            compiled.headers["Authorization"] = `Basic ${basic}`;
          } else if (cred.apiKey && credReq.name === "anthropicApi") {
            compiled.headers["x-api-key"] = cred.apiKey;
          } else if (cred.apiKey) {
            compiled.headers["Authorization"] = `Bearer ${cred.apiKey}`;
          }
        } catch {
          if (credReq.required) {
            throw new Error(`Missing required credential: ${credReq.name}`);
          }
        }
      }
    }

    const response = await ctx.httpRequest(compiled);
    const jsonPayload =
      response.body && typeof response.body === "object" && !Array.isArray(response.body)
        ? (response.body as Record<string, unknown>)
        : { data: response.body };

    output.push({
      json: {
        ...jsonPayload,
        _statusCode: response.statusCode,
      },
      pairedItem: { item: i },
    });
  }

  return [output];
}
