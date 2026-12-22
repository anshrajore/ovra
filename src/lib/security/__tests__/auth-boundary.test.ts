import { describe, expect, it, vi, beforeEach } from "vitest";
import fs from "fs";
import path from "path";
import { NextRequest } from "next/server";

let mockUser: any = null;
let mockAuthError: any = null;

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      getUser: async () => ({
        data: { user: mockUser },
        error: mockAuthError ?? (mockUser ? null : new Error("No session")),
      }),
    },
  }),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: {
      getUser: async () => ({
        data: { user: mockUser },
        error: mockAuthError ?? (mockUser ? null : new Error("No session")),
      }),
    },
  }),
}));

import {
  isProtectedApiRoute,
  isProtectedPageRoute,
  isPublicRoute,
  middleware,
} from "@/middleware";
import { requireUser, UnauthorizedError } from "@/lib/auth/require-user";
import { sanitizeRedirectPath } from "@/lib/auth/safe-redirect";
import { requireSessionContext } from "../auth-guard";
import { GET as getNodes } from "@/app/api/v1/nodes/route";
import { POST as postNodeTest } from "@/app/api/v1/nodes/test/route";
import { POST as postOpenApiImport } from "@/app/api/v1/connectors/openapi/import/route";
import { GET as getGoogleAuthorize } from "@/app/api/v1/oauth/google/authorize/route";

describe("Authentication & Authorization Boundary Regression Suite", () => {
  beforeEach(() => {
    mockUser = null;
    mockAuthError = null;
  });

  it("classifies public and protected routes accurately", () => {
    expect(isPublicRoute("/")).toBe(true);
    expect(isPublicRoute("/auth/login")).toBe(true);
    expect(isPublicRoute("/login")).toBe(true);
    expect(isPublicRoute("/signup")).toBe(true);
    expect(isPublicRoute("/docs")).toBe(true);
    expect(isPublicRoute("/api/health")).toBe(true);
    expect(isPublicRoute("/api/ready")).toBe(true);
    expect(isPublicRoute("/api/v1/webhooks/trg_123")).toBe(true);

    for (const route of [
      "/studio",
      "/canvas",
      "/ai-studio",
      "/testlab",
      "/integrations",
      "/workflows",
      "/executions",
      "/credentials",
      "/settings",
      "/templates",
      "/developers",
      "/onboarding",
    ]) {
      expect(isProtectedPageRoute(route)).toBe(true);
      expect(isPublicRoute(route)).toBe(false);
    }

    for (const api of [
      "/api/v1/workflows",
      "/api/v1/executions",
      "/api/v1/credentials",
      "/api/v1/nodes",
      "/api/v1/nodes/test",
      "/api/v1/oauth/google/authorize",
      "/api/v1/connectors/openapi/import",
      "/api/v1/testlab/run",
    ]) {
      expect(isProtectedApiRoute(api)).toBe(true);
    }
    expect(isProtectedApiRoute("/api/health")).toBe(false);
    expect(isProtectedApiRoute("/api/v1/webhooks/trg_1")).toBe(false);
  });

  it("redirects unauthenticated visitors from Canvas, Studio, AI Studio, and TestLab to /auth/login with next param", async () => {
    for (const p of ["/studio", "/canvas", "/ai-studio", "/testlab", "/integrations", "/settings"]) {
      const req = new NextRequest(`http://localhost:3000${p}?tab=overview`);
      const res = await middleware(req);
      expect(res.status).toBe(307);
      const location = res.headers.get("location") || "";
      expect(location).toContain("/auth/login");
      expect(location).toContain(`next=${encodeURIComponent(`${p}?tab=overview`)}`);
    }
  });

  it("returns 401 from middleware for unauthenticated protected API requests", async () => {
    for (const p of ["/api/v1/workflows", "/api/v1/executions", "/api/v1/credentials", "/api/v1/nodes"]) {
      const req = new NextRequest(`http://localhost:3000${p}`);
      const res = await middleware(req);
      expect(res.status).toBe(401);
    }
  });

  it("allows unauthenticated access to public pages and health/webhook endpoints", async () => {
    for (const p of ["/", "/auth/login", "/login", "/signup", "/api/health", "/api/v1/webhooks/abc"]) {
      const req = new NextRequest(`http://localhost:3000${p}`);
      const res = await middleware(req);
      expect(res.status).toBe(200);
    }
  });

  it("allows authenticated users to access protected routes through middleware", async () => {
    mockUser = { id: "usr_1", email: "dev@ovra.in", app_metadata: { workspace_id: "ws_1" } };
    const req = new NextRequest("http://localhost:3000/studio");
    const res = await middleware(req);
    expect(res.status).toBe(200);
  });

  it("requireUser throws UnauthorizedError without a session and returns user with one", async () => {
    await expect(requireUser()).rejects.toThrow(UnauthorizedError);
    mockUser = { id: "usr_2", email: "owner@ovra.in" };
    const user = await requireUser();
    expect(user.id).toBe("usr_2");
  });

  it("blocks cross-workspace spoofing even when user.app_metadata.workspace_id is unset", async () => {
    mockUser = {
      id: "abcdef12-0000-0000-0000-000000000000",
      email: "user@ovra.in",
      app_metadata: {},
    };

    const result = await requireSessionContext(
      new Request("http://localhost:3000/api/v1/workflows?workspaceId=ws_victim"),
      { minRole: "viewer", requestedWorkspaceId: "ws_victim" }
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.response.status).toBe(403);
    }
  });

  it("returns 401 on newly hardened API handlers when unauthenticated", async () => {
    const r1 = await getNodes(new Request("http://localhost:3000/api/v1/nodes"));
    expect(r1.status).toBe(401);

    const r2 = await postNodeTest(
      new Request("http://localhost:3000/api/v1/nodes/test", {
        method: "POST",
        body: JSON.stringify({ nodeType: "httpRequest" }),
      })
    );
    expect(r2.status).toBe(401);

    const r3 = await postOpenApiImport(
      new Request("http://localhost:3000/api/v1/connectors/openapi/import", {
        method: "POST",
        body: JSON.stringify({}),
      })
    );
    expect(r3.status).toBe(401);

    const r4 = await getGoogleAuthorize(
      new Request("http://localhost:3000/api/v1/oauth/google/authorize?workspaceId=ws_victim")
    );
    expect(r4.status).toBe(401);
  });

  it("sanitizes post-auth redirect URLs to prevent open redirects (CWE-601)", () => {
    expect(sanitizeRedirectPath("/studio")).toBe("/studio");
    expect(sanitizeRedirectPath("/ai-studio?mode=build")).toBe("/ai-studio?mode=build");
    expect(sanitizeRedirectPath("https://evil.com")).toBe("/studio");
    expect(sanitizeRedirectPath("//evil.com")).toBe("/studio");
    expect(sanitizeRedirectPath("/\\evil.com")).toBe("/studio");
    expect(sanitizeRedirectPath("javascript:alert(1)")).toBe("/studio");
    expect(sanitizeRedirectPath("/studio\r\nSet-Cookie: evil=1")).toBe("/studio");
  });

  it("enables PostgreSQL RLS on Phase 2/3 durable queue and trigger tables", () => {
    const migrationPath = path.join(
      process.cwd(),
      "src/lib/db/migrations/0004_auth_and_rls_hardening.sql"
    );
    const sql = fs.readFileSync(migrationPath, "utf8");
    expect(sql).toContain("ALTER TABLE public.execution_jobs ENABLE ROW LEVEL SECURITY");
    expect(sql).toContain("ALTER TABLE public.execution_idempotency_keys ENABLE ROW LEVEL SECURITY");
    expect(sql).toContain("ALTER TABLE public.trigger_poll_cursors ENABLE ROW LEVEL SECURITY");
  });
});
