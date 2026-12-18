/**
 * India DPDP Rules 2025: PII Classification, Redaction & Erasure Helpers
 */

export type PIICategory = "EMAIL" | "PHONE_IN" | "PAN" | "AADHAAR" | "TOKEN";

export function classifyPII(text: string): PIICategory[] {
  const found = new Set<PIICategory>();
  if (/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(text)) found.add("EMAIL");
  if (/(\+91[\s-]?)?[6-9]\d{9}\b/.test(text)) found.add("PHONE_IN");
  if (/\b[A-Z]{5}[0-9]{4}[A-Z]\b/.test(text)) found.add("PAN");
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(text)) found.add("AADHAAR");
  if (/(Bearer\s+|xoxb-|sk-live-|AIza)[A-Za-z0-9._-]+/i.test(text)) found.add("TOKEN");
  return Array.from(found);
}

export function redactPII(value: unknown): unknown {
  if (typeof value === "string") {
    return value
      .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, "[EMAIL_REDACTED]")
      .replace(/(\+91[\s-]?)?[6-9]\d{9}\b/g, "[PHONE_REDACTED]")
      .replace(/\b[A-Z]{5}[0-9]{4}[A-Z]\b/g, "[PAN_REDACTED]")
      .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, "[AADHAAR_REDACTED]")
      .replace(/(Bearer\s+)[A-Za-z0-9._-]+/gi, "$1[REDACTED]");
  }
  if (Array.isArray(value)) return value.map(redactPII);
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (/^(email|phone|aadhaar|pan|password|token|secret)$/i.test(k)) {
        out[k] = "[PII_REDACTED]";
      } else {
        out[k] = redactPII(v);
      }
    }
    return out;
  }
  return value;
}
