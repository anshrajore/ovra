import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type WorkspaceRole = "owner" | "admin" | "editor" | "operator" | "viewer";

const ROLE_RANK: Record<WorkspaceRole, number> = {
  viewer: 1,
  operator: 2,
  editor: 3,
  admin: 4,
  owner: 5,
};

export interface VerifiedSessionContext {
  userId: string;
  email: string;
  orgId: string;
  workspaceId: string;
  role: WorkspaceRole;
}

export function hasRequiredRole(actual: WorkspaceRole, required: WorkspaceRole): boolean {
  return (ROLE_RANK[actual] || 0) >= (ROLE_RANK[required] || 0);
}

/**
 * Verifies Origin/Referer on mutating requests to mitigate CSRF.
 */
export function verifyCsrfOrigin(request: Request): boolean {
  const method = request.method.toUpperCase();
  if (["GET", "HEAD", "OPTIONS"].includes(method)) return true;

  const origin = request.headers.get("origin");
  if (!origin) return true; // Non-browser API clients (curl/webhooks) omit Origin
  const host = request.headers.get("host");
  if (!host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}

/**
 * Authorizes an incoming API request using Supabase Auth session cookies or Bearer JWT.
 * Enforces workspace/org membership and minimum RBAC role.
 */
export async function requireSessionContext(
  request: Request,
  options: { minRole?: WorkspaceRole; requestedWorkspaceId?: string } = {}
): Promise<
  | { ok: true; ctx: VerifiedSessionContext }
  | { ok: false; response: NextResponse }
> {
  if (!verifyCsrfOrigin(request)) {
    return {
      ok: false,
      response: NextResponse.json({ success: false, error: "CSRF origin mismatch" }, { status: 403 }),
    };
  }

  try {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data?.user) {
      return {
        ok: false,
        response: NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 }),
      };
    }

    const user = data.user;
    const userOrgId = (user.app_metadata?.org_id as string) || `org_${user.id.slice(0, 8)}`;
    // Never fall back to client-supplied requestedWorkspaceId — prevents cross-tenant spoofing.
    const userWorkspaceId =
      (user.app_metadata?.workspace_id as string) || `ws_${user.id.slice(0, 8)}`;
    const role = ((user.app_metadata?.role as WorkspaceRole) || "owner") as WorkspaceRole;

    if (options.requestedWorkspaceId && options.requestedWorkspaceId !== userWorkspaceId) {
      return {
        ok: false,
        response: NextResponse.json({ success: false, error: "Forbidden: cross-tenant access denied" }, { status: 403 }),
      };
    }

    if (options.minRole && !hasRequiredRole(role, options.minRole)) {
      return {
        ok: false,
        response: NextResponse.json(
          { success: false, error: `Forbidden: requires ${options.minRole} role` },
          { status: 403 }
        ),
      };
    }

    return {
      ok: true,
      ctx: {
        userId: user.id,
        email: user.email || "",
        orgId: userOrgId,
        workspaceId: userWorkspaceId,
        role,
      },
    };
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ success: false, error: "Authentication verification failed" }, { status: 401 }),
    };
  }
}
