/**
 * Validates post-auth redirect destinations to prevent Open Redirect (CWE-601).
 * Only permits same-origin relative paths starting with a single '/'.
 */
export function sanitizeRedirectPath(
  rawNext: string | null | undefined,
  fallback = "/studio"
): string {
  if (!rawNext || typeof rawNext !== "string") return fallback;
  const trimmed = rawNext.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("\r") ||
    trimmed.includes("\n")
  ) {
    return fallback;
  }
  return trimmed;
}
