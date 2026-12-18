import crypto from "crypto";

export type WebhookProviderType = "ovra_hmac" | "razorpay" | "whatsapp";

export function verifyHmacSha256(
  rawBody: string,
  secret: string,
  providedSignature: string,
  prefix = ""
): boolean {
  if (!secret || !providedSignature) return false;
  const expected =
    prefix + crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(providedSignature, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function verifyWebhookSignature(
  provider: WebhookProviderType,
  rawBody: string,
  headers: Headers,
  secret: string
): boolean {
  if (provider === "razorpay") {
    const sig = headers.get("x-razorpay-signature") || "";
    return verifyHmacSha256(rawBody, secret, sig);
  }
  if (provider === "whatsapp") {
    const sig = headers.get("x-hub-signature-256") || "";
    return verifyHmacSha256(rawBody, secret, sig, "sha256=");
  }
  const sig = headers.get("x-ovra-signature") || "";
  return verifyHmacSha256(rawBody, secret, sig);
}

export function isTimestampWithinReplayWindow(
  timestampHeader: string | null,
  maxSkewSeconds = 300
): boolean {
  if (!timestampHeader) return true;
  const ts = Number(timestampHeader);
  if (!Number.isFinite(ts)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  return Math.abs(nowSec - ts) <= maxSkewSeconds;
}
