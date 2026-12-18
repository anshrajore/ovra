# OVRA

Production-grade visual workflow & AI orchestration platform built with Next.js App Router, React 19, `@xyflow/react`, Drizzle ORM, PostgreSQL, and `pnpm`.

## Core Providers & Node Runtime

| Component | Location | Responsibility |
|---|---|---|
| `ExecutionProvider` | `src/lib/providers/execution.ts` | DAG execution (`src/lib/engine/v2/dag-executor.ts`) & bounded worker queue (`worker-queue.ts`) |
| `RealtimeProvider` | `src/lib/providers/realtime.ts` | Live SSE execution stream (`Last-Event-ID` reconnect & keepalive) |
| `DatabaseProvider` | `src/lib/providers/database.ts` | Drizzle ORM + PostgreSQL RLS (`withTenantContext` setting `app.current_tenant_id`) |
| `CredentialProvider` | `src/lib/providers/credential.ts` | AES-256-GCM envelope encryption (per-DEK, KEK rotation, OAuth2 refresh lock) |
| `StorageProvider` | `src/lib/providers/storage.ts` | Large payload (>64 KiB) offloading & binary refs |
| `NodeDefinitionRegistry` | `src/lib/nodes/v2/registry.ts` | Zod-validated declarative + programmatic/trigger nodes with version pinning (17 built-ins) |

## API & DB Security Summary

- **AuthN / RBAC & Tenant Isolation:** Every `/api/v1/*` route verifies Supabase Auth session & workspace role (`owner > admin > editor > operator > viewer`); PostgreSQL RLS enforces `app.current_tenant_id` via `set_config(..., true)`.
- **SSRF Defense:** `safeFetch` blocks RFC1918, loopback, link-local metadata (`169.254.169.254`), IPv6 ULA/link-local, IPv4-mapped IPv6, decimal/octal/hex tricks, DNS rebinding, and strips `Authorization`/`Cookie` on cross-origin redirects.
- **Sandboxed Execution:** Code node executes in an isolated child process (`env` stripped of secrets, `--max-old-space-size=64`, SIGKILL timeout); ExpressionEngine prohibits `eval()`, `__proto__`, and `constructor` traversal.
- **Webhooks & DPDP 2025:** Constant-time HMAC-SHA256 (`X-Razorpay-Signature`, `X-Hub-Signature-256`), replay window, `413`/`429` guards, idempotency deduplication, PII redaction, and `/api/v1/privacy/erasure`.

## Quickstart

```bash
cp .env.example .env.local
pnpm install
pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm dev
```

### Required `.env` Keys (Production)
`DATABASE_URL`, `OVRA_CREDENTIAL_KEK` (32+ chars), `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `OVRA_WEBHOOK_SECRET`, `REDIS_URL` (optional in dev).
