<p align="center">
  <img src="./docs/assets/ovra-banner.svg" alt="OVRA — Visual Workflow Automation & AI Orchestration" width="100%" />
</p>

<p align="center">
  <strong>Visual Workflow Automation &amp; AI Orchestration Platform</strong><br/>
  Built with Next.js App Router · React 19 · React Flow · Drizzle ORM · PostgreSQL · Supabase
</p>

---

## Overview

**OVRA** is a production-oriented SaaS workflow automation platform engineered for reliable multi-step integrations, AI orchestration, and India-first business stacks. Design graphs visually in the Studio canvas, connect OAuth2 and API credentials securely, test resilience in TestLab, and stream live execution telemetry over Server-Sent Events (SSE).

<p align="center">
  <img src="./docs/assets/ovra-architecture.svg" alt="OVRA Runtime Architecture" width="100%" />
</p>

---

## Key Capabilities

| Capability | Description |
|---|---|
| **Visual Workflow Studio** | Interactive `@xyflow/react` canvas with blank-first workspace creation, live SSE node/edge execution pulses, undo/redo, JSON import/export, and version pinning. |
| **102+ Built-In Nodes (`v2`)** | Zod-validated declarative REST & programmatic nodes with `pairedItem` item lineage, multi-port routing, and per-node fixture workflows. |
| **Direct Google Workspace Suite (24)** | Native OAuth2 PKCE connection powering Gmail, Sheets, Drive, Docs, Calendar, Contacts, Forms, Tasks, Meet, Slides, Chat, Admin Directory, Keep, Classroom, Vault, Groups Settings, Apps Script, and 7 polling triggers. |
| **SaaS, DevOps, AI & India Stack** | OpenAI, Google Gemini, Anthropic Claude, Slack, Discord, Microsoft Teams & Outlook, Notion, Airtable, HubSpot, Salesforce, Pipedrive, Linear, Jira, Asana, Trello, ClickUp, Monday.com, Zendesk, Intercom, GitHub, GitLab, Shopify, Stripe, Razorpay, Cashfree, UPI Intent, WhatsApp Cloud, Gupshup, Zoho CRM, Freshdesk, Supabase, Pinecone, PagerDuty, Sentry, Datadog, Cloudflare, Vercel, Netlify, and more. |
| **Fault-Injection TestLab** | Pre-publish chaos sandbox to test how workflows handle 429 rate limits, 30s timeouts, and >64 KiB payload offloading before going live. |

---

## Security & Compliance Architecture

- **Tenant Isolation & RBAC:** Session-authenticated routes with role checks (`owner > admin > editor > operator > viewer`) and PostgreSQL Row-Level Security (`app.current_tenant_id`).
- **Envelope-Encrypted Credentials:** Per-credential AES-256-GCM data encryption keys, KEK rotation support, OAuth2 refresh mutex locking, and automatic secret redaction.
- **SSRF & Redirect Protection:** Outbound HTTP requests block RFC1918 private ranges, loopback, cloud metadata (`169.254.169.254`), IPv6 ULA/link-local, IPv4-mapped IPv6, obfuscated IPs, DNS rebinding, and cross-origin `Authorization` / `Cookie` leaks.
- **Isolated Code Sandbox:** Custom JavaScript executes in an isolated child process with stripped `env`, memory caps, and hard `SIGKILL` timeouts (no `vm2`, no `eval()`).
- **2nd Security Agent (Secret-Leak Guardian):** Pre-commit hooks (`pnpm security:secrets`) and GitHub Actions CI block exposed API keys, tracked `.env` files, and client-bundle server env leaks before code reaches GitHub.
- **DPDP Rules 2025 Ready:** Built-in PII classification/redaction and workspace data erasure endpoints.

---

## Quickstart

```bash
cp .env.example .env.local
pnpm install
pnpm security:check && pnpm security:secrets && pnpm lint && pnpm typecheck && pnpm test && pnpm build
pnpm dev
```

### Required Environment Variables

Configure these in `.env.local` (never commit `.env*` files):

- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- `DATABASE_URL`
- `OVRA_CREDENTIAL_KEK` (32+ characters)
- `OVRA_WEBHOOK_SECRET`
- `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`
- `REDIS_URL` *(optional in local development)*

---

## License & Copyright

**Copyright © 2026 Ansh Rajore. All Rights Reserved.**

This repository and its source code are proprietary software owned by **Ansh Rajore**. Unauthorized copying, redistribution, or commercial use without explicit written permission is prohibited.
