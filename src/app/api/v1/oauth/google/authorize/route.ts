import crypto from "crypto";
import { NextResponse } from "next/server";
import { buildGoogleAuthorizeUrl, generatePkcePair } from "@/lib/security/google-oauth";
import { requireSessionContext } from "@/lib/security/auth-guard";
import { sanitizeRedirectPath } from "@/lib/auth/safe-redirect";

/**
 * Same-tab OAuth2 initiation (zero popups/new tabs).
 * Stores signed state + PKCE verifier in an HttpOnly cookie and redirects in-tab.
 */
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const returnTo = sanitizeRedirectPath(searchParams.get("returnTo"), "/credentials");
  const requestedWorkspaceId = searchParams.get("workspaceId") || undefined;

  const auth = await requireSessionContext(request, {
    minRole: "admin",
    requestedWorkspaceId,
  });
  if (!auth.ok) return auth.response;
  const workspaceId = auth.ctx.workspaceId;

  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID;
  if (!clientId) {
    return NextResponse.json(
      {
        success: false,
        error: "GOOGLE_OAUTH_CLIENT_ID is not configured on the server.",
        manualStep: "Set GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET in .env.local",
      },
      { status: 501 }
    );
  }

  const state = crypto.randomBytes(24).toString("hex");
  const { verifier, challenge } = generatePkcePair();
  const redirectUri = `${origin}/api/v1/oauth/google/callback`;

  const authUrl = buildGoogleAuthorizeUrl({
    clientId,
    redirectUri,
    state,
    codeChallenge: challenge,
  });

  const cookiePayload = JSON.stringify({ state, verifier, returnTo, workspaceId });
  const response = NextResponse.redirect(authUrl);
  response.cookies.set("ovra_google_oauth", cookiePayload, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 600,
    path: "/",
  });
  return response;
}
