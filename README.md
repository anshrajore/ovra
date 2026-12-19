# OVRA

Visual workflow automation and AI orchestration platform built with **Next.js App Router**, **React 19**, **`@xyflow/react`**, **Drizzle ORM**, and **PostgreSQL**.

## Core Architecture

| Layer | Purpose |
|---|---|
| `ExecutionProvider` | DAG executor with per-item processing, `pairedItem` lineage, partial runs, retries with backoff, cancellation, idempotency, and bounded worker queues |
| `RealtimeProvider` | Live SSE execution stream (`Last-Event-ID` reconnect, keepalive, monotonic sequence numbers) |
| `DatabaseProvider` | Drizzle ORM + PostgreSQL Row-Level Security (`app.current_tenant_id`) |
| `CredentialProvider` | AES-256-GCM envelope encryption (per-credential DEK, KEK rotation, OAuth2 refresh mutex, secret redaction) |
| `StorageProvider` | Large payload (>64 KiB) offloading and binary references |
| `NodeDefinitionRegistry` | Zod-validated declarative REST + programmatic/trigger nodes with version pinning (52 built-ins) |

## Built-In Nodes (52)

- **Core, Flow & Triggers:** Webhook (test + production URLs), Schedule Trigger, Error Trigger, IF, Switch, Merge, Loop (`SplitInBatches`), Wait, Filter, Aggregate, Split Out, Stop & Error, HTTP Request (SSRF-guarded), Code (isolated child process), AI Agent (bounded iterations & token budget).
- **Google Workspace (24):** Gmail, Gmail Trigger, Sheets, Sheets Trigger, Drive, Drive Trigger, Docs, Calendar, Calendar Trigger, Contacts, Forms, Forms Trigger, Tasks, Tasks Trigger, Meet, Slides, Chat, Chat Trigger, Admin Directory, Keep, Classroom, Vault, Groups Settings, Apps Script.
- **Messaging, Dev & AI:** Slack, Discord, Telegram, Resend Email, Notion, GitHub, Stripe, OpenAI, Google Gemini, Anthropic Claude.
- **India-First:** WhatsApp Business Cloud, Razorpay, UPI Intent / VPA.

## Security & Compliance

- **AuthN / RBAC & Isolation:** Session + role verification (`owner > admin > editor > operator > viewer`) on API routes with PostgreSQL RLS tenant scoping.
- **SSRF Protection:** Blocks RFC1918, loopback, link-local metadata (`169.254.169.254`), IPv6 ULA/link-local, IPv4-mapped IPv6, decimal/octal/hex obfuscation, DNS rebinding, and cross-origin redirect auth leaks.
- **Sandboxed Execution:** Code node runs in a separate child process with stripped `env`, memory cap, and SIGKILL timeout (no `vm2`); expression engine forbids `eval()`, `new Function()`, and prototype traversal.
- **Continuous Security:** Daily & PR checks via `.github/workflows/security.yml` and `pnpm security:check`.
- **DPDP Rules 2025:** PII classification/redaction and workspace erasure endpoint.

## Quickstart

```bash
cp .env.example .env.local
pnpm install
pnpm lint && pnpm typecheck && pnpm test && pnpm security:check && pnpm build
pnpm dev
```

### Environment Keys

`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `OVRA_CREDENTIAL_KEK` (32+ chars), `OVRA_WEBHOOK_SECRET`, `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `REDIS_URL` (optional in dev).
