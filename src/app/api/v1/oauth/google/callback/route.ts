import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { credentialBroker } from "@/lib/security/credential-broker";
import { requireSessionContext } from "@/lib/security/auth-guard";
import { sanitizeRedirectPath } from "@/lib/auth/safe-redirect";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const err = searchParams.get("error");

  const cookieStore = await cookies();
  const rawCookie = cookieStore.get("ovra_google_oauth")?.value;

  if (!rawCookie) {
    return NextResponse.redirect(`${origin}/credentials?oauth_error=missing_state_cookie`);
  }

  let parsedCookie: { state: string; verifier: string; returnTo: string; workspaceId: string };
  try {
    parsedCookie = JSON.parse(rawCookie);
  } catch {
    return NextResponse.redirect(`${origin}/credentials?oauth_error=corrupt_state_cookie`);
  }

  const safeReturn = sanitizeRedirectPath(parsedCookie.returnTo, "/credentials");

  const auth = await requireSessionContext(request, {
    minRole: "admin",
    requestedWorkspaceId: parsedCookie.workspaceId,
  });
  if (!auth.ok) {
    return NextResponse.redirect(`${origin}/auth/login?next=${encodeURIComponent(safeReturn)}`);
  }

  if (err) {
    return NextResponse.redirect(`${origin}${safeReturn}?oauth_error=${encodeURIComponent(err)}`);
  }

  if (!code || !state || state !== parsedCookie.state) {
    return NextResponse.redirect(`${origin}${safeReturn}?oauth_error=state_mismatch`);
  }

  const clientId = process.env.GOOGLE_OAUTH_CLIENT_ID || "";
  const clientSecret = process.env.GOOGLE_OAUTH_CLIENT_SECRET || "";
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${origin}${safeReturn}?oauth_error=missing_oauth_client`);
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: `${origin}/api/v1/oauth/google/callback`,
      grant_type: "authorization_code",
      code_verifier: parsedCookie.verifier,
    }),
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(`${origin}${safeReturn}?oauth_error=token_exchange_failed`);
  }

  const tokens = (await tokenRes.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
    scope?: string;
  };

  await credentialBroker.storeCredential({
    workspaceId: auth.ctx.workspaceId,
    connectorId: "googleOAuth2Api",
    accountLabel: "Google Workspace OAuth2",
    authType: "oauth2",
    secret: {
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token || "",
      scope: tokens.scope || "",
      expiresAt: new Date(Date.now() + (tokens.expires_in || 3600) * 1000).toISOString(),
    },
  });

  const res = NextResponse.redirect(`${origin}${safeReturn}?oauth_connected=google`);
  res.cookies.delete("ovra_google_oauth");
  return res;
}
