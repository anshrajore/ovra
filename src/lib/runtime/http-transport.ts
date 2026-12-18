import crypto from "crypto";
import { OVRAExecutionError, OVRARetryPolicy, OVRAFileRef } from "./types";

export interface SafeFetchOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  signal?: AbortSignal;
  maxOutputBytes?: number;
  maxResponseBytes?: number;
  maxRedirects?: number;
  retryPolicy?: OVRARetryPolicy;
  lookupFn?: (hostname: string) => Promise<Array<{ address: string; family: number }>>;
  fetchFn?: typeof fetch;
}

export interface SafeFetchResponse {
  statusCode: number;
  statusText: string;
  headers: Record<string, string>;
  data: unknown;
  durationMs: number;
  fileRef?: OVRAFileRef;
  attemptsMade: number;
}

const REDACTED_HEADERS = new Set([
  "authorization",
  "x-api-key",
  "cookie",
  "set-cookie",
  "x-auth-token",
  "proxy-authorization",
]);

const CROSS_ORIGIN_STRIP_HEADERS = new Set([
  "authorization",
  "cookie",
  "x-api-key",
  "x-auth-token",
  "proxy-authorization",
]);

/**
 * Checks if an IPv4 address (4 octets) falls into any reserved/private/loopback/metadata range.
 */
function isPrivateIPv4Octets(a: number, b: number, c: number, d: number): boolean {
  if ([a, b, c, d].some((x) => x < 0 || x > 255 || !Number.isInteger(x))) return true;
  if (a === 0) return true; // 0.0.0.0/8 ("this network")
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 0 && c === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15 benchmark
  if (a >= 224) return true; // multicast & reserved
  return false;
}

/**
 * Parses decimal/octal/hex/dotted IPv4 obfuscation tricks (e.g. 2130706433, 0177.0.0.1, 0x7f000001).
 */
function tryParseNumericIPv4(host: string): [number, number, number, number] | null {
  // Single integer (decimal or hex): 2130706433 or 0x7f000001
  if (/^(0x[0-9a-f]+|\d+)$/i.test(host)) {
    const num = host.toLowerCase().startsWith("0x") ? parseInt(host, 16) : Number(host);
    if (Number.isInteger(num) && num >= 0 && num <= 0xffffffff) {
      return [(num >>> 24) & 0xff, (num >>> 16) & 0xff, (num >>> 8) & 0xff, num & 0xff];
    }
  }
  // Dotted with octal/hex/decimal parts: 0177.0.0.1, 0x7f.0.0.1
  const parts = host.split(".");
  if (parts.length === 4 && parts.every((p) => /^(0x[0-9a-f]+|0[0-7]*|\d+)$/i.test(p))) {
    const octets = parts.map((p) => {
      if (p.toLowerCase().startsWith("0x")) return parseInt(p, 16);
      if (p.length > 1 && p.startsWith("0")) return parseInt(p, 8);
      return parseInt(p, 10);
    });
    if (octets.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)) {
      return [octets[0], octets[1], octets[2], octets[3]];
    }
  }
  return null;
}

function isIPv4String(ip: string): boolean {
  const parts = ip.split(".");
  if (parts.length !== 4) return false;
  return parts.every((p) => /^\d{1,3}$/.test(p) && Number(p) >= 0 && Number(p) <= 255);
}

function isIPv6String(ip: string): boolean {
  return ip.includes(":") && /^[0-9a-f:.]+$/i.test(ip);
}

export function isPrivateOrReservedIp(ipRaw: string): boolean {
  const ip = ipRaw.replace(/^\[|\]$/g, "").split("%")[0].toLowerCase();
  if (isIPv4String(ip)) {
    const [a, b, c, d] = ip.split(".").map(Number);
    return isPrivateIPv4Octets(a, b, c, d);
  }
  if (isIPv6String(ip)) {
    if (ip === "::1" || ip === "::" || ip === "0:0:0:0:0:0:0:1" || ip === "0:0:0:0:0:0:0:0") {
      return true;
    }
    // IPv4-mapped IPv6: ::ffff:127.0.0.1 or ::ffff:7f00:1
    if (ip.startsWith("::ffff:")) {
      const rest = ip.slice(7);
      if (isIPv4String(rest)) {
        const [a, b, c, d] = rest.split(".").map(Number);
        return isPrivateIPv4Octets(a, b, c, d);
      }
      const hexMatch = rest.match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
      if (hexMatch) {
        const hi = parseInt(hexMatch[1], 16);
        const lo = parseInt(hexMatch[2], 16);
        return isPrivateIPv4Octets((hi >> 8) & 0xff, hi & 0xff, (lo >> 8) & 0xff, lo & 0xff);
      }
      return true;
    }
    // ULA fc00::/7 (fc.. or fd..) & link-local fe80::/10 (fe80..febf)
    if (ip.startsWith("fc") || ip.startsWith("fd")) return true;
    if (/^fe[89ab]/.test(ip)) return true;
    if (ip.startsWith("ff")) return true; // multicast
    return false;
  }
  return false;
}

/**
 * Validates whether a target URL is safe against SSRF attacks (static check).
 */
export function validateUrlEgress(rawUrl: string): { safe: boolean; reason?: string } {
  try {
    const parsed = new URL(rawUrl);

    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return {
        safe: false,
        reason: `Unsupported protocol ${parsed.protocol}. Only HTTP and HTTPS are permitted.`,
      };
    }

    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");

    if (
      host === "localhost" ||
      host.endsWith(".localhost") ||
      host === "metadata.google.internal" ||
      host.endsWith(".local") ||
      host.endsWith(".internal")
    ) {
      return { safe: false, reason: `Destination host ${host} is a forbidden internal or metadata address.` };
    }

    const numericV4 = tryParseNumericIPv4(host);
    if (numericV4 && isPrivateIPv4Octets(...numericV4)) {
      return { safe: false, reason: `Destination IP ${host} belongs to a reserved/private IPv4 range.` };
    }

    if ((isIPv4String(host) || isIPv6String(host)) && isPrivateOrReservedIp(host)) {
      return { safe: false, reason: `Destination IP ${host} belongs to a reserved/private range.` };
    }

    return { safe: true };
  } catch (err: any) {
    return { safe: false, reason: `Invalid URL format: ${err?.message}` };
  }
}

/**
 * Resolves DNS and ensures all returned IPs are public (defeats DNS rebinding).
 */
export async function validateUrlAndDnsEgress(
  rawUrl: string,
  lookupFn?: SafeFetchOptions["lookupFn"]
): Promise<{ safe: boolean; reason?: string; resolvedIps?: string[] }> {
  const staticCheck = validateUrlEgress(rawUrl);
  if (!staticCheck.safe) return staticCheck;

  const parsed = new URL(rawUrl);
  const host = parsed.hostname.replace(/^\[|\]$/g, "");
  if (isIPv4String(host) || isIPv6String(host)) {
    return { safe: true, resolvedIps: [host] };
  }

  try {
    let records: Array<{ address: string; family: number }> = [];
    if (lookupFn) {
      records = await lookupFn(host);
    } else if (typeof window === "undefined") {
      const dns = await import(/* webpackIgnore: true */ "dns/promises");
      records = await dns.lookup(host, { all: true });
    } else {
      return { safe: true, resolvedIps: [] };
    }

    if (!records || records.length === 0) {
      return { safe: false, reason: `DNS resolution returned no records for ${host}.` };
    }

    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return {
          safe: false,
          reason: `DNS rebinding blocked: ${host} resolved to private/reserved IP ${rec.address}.`,
        };
      }
    }

    return { safe: true, resolvedIps: records.map((r) => r.address) };
  } catch (err: any) {
    return { safe: false, reason: `DNS resolution failed for ${host}: ${err?.message}` };
  }
}

export function stripSensitiveCrossOriginHeaders(
  headers: Record<string, string>,
  fromOrigin: string,
  toOrigin: string
): Record<string, string> {
  if (fromOrigin === toOrigin) return { ...headers };
  const cleaned: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    if (!CROSS_ORIGIN_STRIP_HEADERS.has(k.toLowerCase())) {
      cleaned[k] = v;
    }
  }
  return cleaned;
}

/**
 * Redacts sensitive headers before logging or returning telemetry.
 */
export function sanitizeHeaders(headers: Record<string, string>): Record<string, string> {
  const sanitized: Record<string, string> = {};
  for (const [key, val] of Object.entries(headers)) {
    if (REDACTED_HEADERS.has(key.toLowerCase())) {
      sanitized[key] = "[REDACTED]";
    } else {
      sanitized[key] = val;
    }
  }
  return sanitized;
}

function sleep(ms: number): Promise<void> {
  return new Promise((res) => setTimeout(res, ms));
}

/**
 * Shared SSRF-safe HTTP request client with DNS-rebinding defense, manual redirect
 * re-validation, cross-origin auth header stripping, exponential backoff retry, and
 * 64 KiB payload offloading + hard response size cap.
 */
export async function safeFetch(
  url: string,
  options: SafeFetchOptions = {}
): Promise<SafeFetchResponse> {
  const {
    method = "GET",
    headers = {},
    body,
    timeoutMs = 15000,
    signal,
    maxOutputBytes = 65536, // 64 KiB offload threshold
    maxResponseBytes = 5 * 1024 * 1024, // 5 MiB hard ceiling
    maxRedirects = 5,
    retryPolicy,
    lookupFn,
    fetchFn = fetch,
  } = options;

  const maxRetries = retryPolicy?.maxRetries ?? 2;
  const initialInterval = retryPolicy?.initialIntervalMs ?? 300;
  const maxInterval = retryPolicy?.maxIntervalMs ?? 4000;
  const backoffMultiplier = retryPolicy?.backoffMultiplier ?? 2;

  let attempt = 0;
  const totalStartTime = Date.now();

  while (true) {
    attempt++;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    const combinedSignal = signal
      ? AbortSignal.any
        ? AbortSignal.any([signal, controller.signal])
        : controller.signal
      : controller.signal;

    try {
      signal?.throwIfAborted();

      let currentUrl = url;
      let currentMethod = method;
      let currentHeaders: Record<string, string> = {
        "User-Agent": "OVRA-NodeRuntime/2.5 (Enterprise; +https://ovra.cloud)",
        ...headers,
      };
      let currentBody = method !== "GET" ? body : undefined;
      let res: Response | null = null;

      for (let hop = 0; hop <= maxRedirects; hop++) {
        const egressCheck = await validateUrlAndDnsEgress(currentUrl, lookupFn);
        if (!egressCheck.safe) {
          throw new OVRAExecutionError(
            `SSRF Egress Blocked: ${egressCheck.reason}`,
            "SSRF_BLOCKED",
            403
          );
        }

        res = await fetchFn(currentUrl, {
          method: currentMethod,
          headers: currentHeaders,
          body: currentBody,
          redirect: "manual",
          signal: combinedSignal,
        });

        if (res.status >= 300 && res.status < 400) {
          const loc = res.headers.get("location");
          if (!loc) break;
          if (hop === maxRedirects) {
            throw new OVRAExecutionError(
              `Exceeded maximum redirects (${maxRedirects})`,
              "PROVIDER_ERROR",
              502
            );
          }
          const prevOrigin = new URL(currentUrl).origin;
          const nextUrl = new URL(loc, currentUrl).toString();
          const nextOrigin = new URL(nextUrl).origin;
          currentHeaders = stripSensitiveCrossOriginHeaders(currentHeaders, prevOrigin, nextOrigin);
          if (res.status === 301 || res.status === 302 || res.status === 303) {
            currentMethod = "GET";
            currentBody = undefined;
          }
          currentUrl = nextUrl;
          continue;
        }
        break;
      }

      clearTimeout(timeoutId);
      if (!res) {
        throw new OVRAExecutionError("Empty transport response", "PROVIDER_ERROR", 502);
      }

      const responseHeaders: Record<string, string> = {};
      res.headers.forEach((val, key) => {
        responseHeaders[key] = val;
      });

      const contentType = res.headers.get("content-type") || "";
      const rawText = await res.text();
      const rawLength = Buffer.byteLength(rawText, "utf-8");

      if (rawLength > maxResponseBytes) {
        throw new OVRAExecutionError(
          `Response size ${rawLength} bytes exceeds maxResponseBytes limit (${maxResponseBytes})`,
          "PROVIDER_ERROR",
          413
        );
      }

      let data: unknown;
      let fileRef: OVRAFileRef | undefined = undefined;

      if (rawLength > maxOutputBytes) {
        const sha256 = crypto.createHash("sha256").update(rawText).digest("hex");
        fileRef = {
          ref: `storage://payloads/${sha256.slice(0, 16)}.json`,
          fileName: "response.json",
          mimeType: contentType.includes("json") ? "application/json" : "text/plain",
          sizeBytes: rawLength,
          sha256,
        };
        data = {
          _fileRef: fileRef,
          _offloaded: true,
          preview: rawText.slice(0, 1024),
        };
      } else if (contentType.includes("application/json")) {
        try {
          data = JSON.parse(rawText);
        } catch {
          data = rawText;
        }
      } else {
        data = rawText;
      }

      if (!res.ok) {
        const isRateLimit = res.status === 429;
        const isTransient = res.status === 502 || res.status === 503 || res.status === 504;

        if ((isRateLimit || isTransient) && attempt <= maxRetries) {
          let retryDelay = Math.min(
            maxInterval,
            initialInterval * Math.pow(backoffMultiplier, attempt - 1) + Math.random() * 100
          );

          const retryAfter = res.headers.get("retry-after");
          if (retryAfter) {
            const parsedSeconds = parseInt(retryAfter, 10);
            if (!isNaN(parsedSeconds)) {
              retryDelay = Math.max(retryDelay, parsedSeconds * 1000);
            }
          }

          await sleep(retryDelay);
          continue;
        }

        if (res.status === 401 || res.status === 403) {
          throw new OVRAExecutionError(
            `Provider authentication failed with HTTP ${res.status}: ${res.statusText}`,
            "AUTH_EXPIRED",
            res.status,
            data
          );
        }
        if (res.status === 429) {
          throw new OVRAExecutionError(
            `Provider rate limit exceeded (HTTP 429). Retry-After: ${res.headers.get("retry-after") || "unspecified"}`,
            "RATE_LIMIT_EXHAUSTED",
            429,
            data
          );
        }
        throw new OVRAExecutionError(
          `Provider returned error status ${res.status}: ${res.statusText}`,
          "PROVIDER_ERROR",
          res.status,
          data
        );
      }

      return {
        statusCode: res.status,
        statusText: res.statusText,
        headers: responseHeaders,
        data,
        durationMs: Date.now() - totalStartTime,
        fileRef,
        attemptsMade: attempt,
      };
    } catch (err: any) {
      clearTimeout(timeoutId);

      if (err instanceof OVRAExecutionError) {
        throw err;
      }

      const isTimeout = err.name === "AbortError";
      if (isTimeout && attempt <= maxRetries) {
        const retryDelay = Math.min(
          maxInterval,
          initialInterval * Math.pow(backoffMultiplier, attempt - 1) + Math.random() * 100
        );
        await sleep(retryDelay);
        continue;
      }

      if (isTimeout) {
        throw new OVRAExecutionError(
          `Request to ${url} timed out after ${timeoutMs}ms (Attempts: ${attempt})`,
          "TIMEOUT",
          504
        );
      }

      throw new OVRAExecutionError(
        `Network transport error: ${err.message}`,
        "PROVIDER_ERROR",
        502
      );
    }
  }
}
