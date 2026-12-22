import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const PUBLIC_PAGE_PREFIXES = [
  "/auth",
  "/login",
  "/signup",
  "/docs",
  "/privacy",
  "/terms",
  "/cookies",
  "/acceptable-use",
  "/dpa",
];

const PUBLIC_API_PREFIXES = [
  "/api/health",
  "/api/ready",
  "/api/v1/webhooks/",
  "/api/v1/oauth/google/callback",
];

const PROTECTED_PAGE_PREFIXES = [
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
];

export function isPublicRoute(pathname: string): boolean {
  if (pathname === "/") return true;
  if (PUBLIC_PAGE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return true;
  }
  if (PUBLIC_API_PREFIXES.some((p) => pathname === p || pathname.startsWith(p))) {
    return true;
  }
  return false;
}

export function isProtectedPageRoute(pathname: string): boolean {
  return PROTECTED_PAGE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function isProtectedApiRoute(pathname: string): boolean {
  if (!pathname.startsWith("/api/")) return false;
  return !PUBLIC_API_PREFIXES.some((p) => pathname === p || pathname.startsWith(p));
}

function applySecurityHeaders(response: NextResponse): NextResponse {
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  response.headers.set(
    "Content-Security-Policy",
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://generativelanguage.googleapis.com",
      "frame-ancestors 'none'",
    ].join("; ")
  );
  return response;
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Protect internal runtime test endpoint in production
  if (
    pathname.startsWith("/api/v1/test/runtime") &&
    process.env.NODE_ENV === "production"
  ) {
    return applySecurityHeaders(
      NextResponse.json({ success: false, error: "Forbidden in production" }, { status: 403 })
    );
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const needsAuthCheck = isProtectedPageRoute(pathname) || isProtectedApiRoute(pathname);
  if (!needsAuthCheck || isPublicRoute(pathname)) {
    return applySecurityHeaders(response);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://placeholder-ovra.supabase.co";
  const supabaseAnonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    "placeholder-anon-key";

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({
          request: {
            headers: request.headers,
          },
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    if (isProtectedApiRoute(pathname)) {
      return applySecurityHeaders(
        NextResponse.json({ success: false, error: "Authentication required" }, { status: 401 })
      );
    }

    const loginUrl = new URL("/auth/login", request.url);
    const nextPath = `${pathname}${search}`;
    if (nextPath && nextPath !== "/") {
      loginUrl.searchParams.set("next", nextPath);
    }
    return applySecurityHeaders(NextResponse.redirect(loginUrl));
  }

  return applySecurityHeaders(response);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
