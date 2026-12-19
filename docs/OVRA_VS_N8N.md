# OVRA vs n8n — Repository Audit & Parity Matrix

**Audit Date:** 2026-12-19  
**Baseline:** `main` @ `75042bf` (read-only audit of source, DB schema, API routes, UI pages, and tests)

---

## 1. Repository Inventory Summary

- **App Pages (23 UI pages):** `/`, `/studio`, `/workflows`, `/executions`, `/credentials`, `/integrations`, `/templates`, `/ai-studio`, `/testlab`, `/settings`, `/onboarding`, `/developers`, `/developers/api-keys`, `/developers/webhooks`, `/auth/*` (`login`, `register`, `forgot-password`, `reset-password`, `callback`), `/privacy`, `/terms`, `/acceptable-use`, `/cookies`, `/dpa`.
- **API Routes (14 endpoints under `src/app/api/`):**
  - `/api/health`, `/api/ready`
  - `/api/v1/workflows`, `/api/v1/executions`, `/api/v1/executions/[id]/events`
  - `/api/v1/nodes`, `/api/v1/nodes/test`, `/api/v1/test/runtime`
  - `/api/v1/credentials`, `/api/v1/webhooks/[triggerId]`
  - `/api/v1/connectors/openapi/import`, `/api/v1/privacy/erasure`
  - `/api/v1/oauth/google/authorize`, `/api/v1/oauth/google/callback`, `/api/v1/oauth/google/status`, `/api/v1/oauth/google/test`, `/api/v1/oauth/google/disconnect`, `/api/v1/oauth/google/spreadsheets`
- **Database Schema (`src/lib/db/schema.ts`):** 33 `pgTable` definitions with SQL RLS policies (`0001_ovra_rls_policies.sql`, `0002_tenant_guc_and_dpdp.sql`).
- **Node & Runtime Systems:**
  - `src/lib/nodes/v2/`: 36 Zod-validated `NodeDefinition`s (9 core/flow/AI/code + 24 Google Workspace + 3 India-first).
  - `src/lib/node-platform/`: 15 legacy `OVRANodeDefinition`s.
  - `src/lib/runtime/`: `OVRAItem` + `safeFetch` SSRF transport + 4 runtime executors.
  - **Gap:** `WorkflowCanvas` (`src/components/studio/WorkflowCanvas.tsx`) still executes via `BoundedExecutionSimulator` (`src/lib/simulator/engine.ts`) instead of `executeDAGWorkflow` (`src/lib/engine/v2/dag-executor.ts`) + `BoundedWorkerQueue`.
  - **Build Gap (Resolved):** Client-safe `BUILTIN_NODE_CATALOG_V2` (`src/lib/nodes/v2/builtins/catalog.ts`) isolates `code-sandbox.ts` (`child_process`) strictly server-side.

---

## 2. OVRA vs n8n Parity Matrix

| Feature | n8n Behavior | OVRA Status | Evidence (File Paths) | Effort | Impact |
|---|---|---|---|---|---|
| **Triggers: Webhook** | Test + Production URLs, method/path routing, signature verification | **partial** | `src/lib/nodes/v2/builtins/webhook.ts`, `src/app/api/v1/webhooks/[triggerId]/route.ts` (hardcodes `initialWorkflow.id`, lacks `/test/` route) | S | 5 |
| **Triggers: Cron / Schedule** | Durable cron scheduler firing workflows in background | **missing** | `src/lib/node-platform/nodes/core-triggers.ts` (manifest only; no durable scheduler loop/worker) | M | 5 |
| **Triggers: Polling** | Polling base class with static cursor state | **partial** | `google-workspace-admin.ts` + `google-{forms,chat,tasks}-trigger.ts` (`poll()` defined on 7 Google triggers, no scheduler loop yet) | M | 4 |
| **Triggers: Form / Chat** | Built-in hosted form & chat trigger nodes | **partial** | `ovra.googleFormsTrigger` and `ovra.googleChatTrigger` polling triggers implemented; native OVRA hosted form trigger pending | M | 3 |
| **Triggers: App Events** | Native provider event triggers | **partial** | 7 Google polling triggers defined (`gmail`, `sheets`, `drive`, `calendar`, `forms`, `chat`, `tasks`); not wired to scheduler | M | 4 |
| **Triggers: Error Trigger** | Dedicated `Error Trigger` node invoked by Error Workflow | **missing** | `BoundedWorkerQueue` has `onErrorWorkflowTrigger` hook (`src/lib/engine/v2/worker-queue.ts`), no `ovra.errorTrigger` node | S | 4 |
| **Flow: IF & Switch** | Multi-port conditional routing (`true`/`false`, `0..n`) | **done** | `src/lib/nodes/v2/builtins/flow.ts` (`ifNodeV2`, `switchNodeV2`), `src/lib/nodes/v2/__tests__/registry-and-nodes.test.ts` | S | 5 |
| **Flow: Merge & Loop** | Multi-parent Merge + SplitInBatches loop | **done** | `src/lib/nodes/v2/builtins/flow.ts` (`mergeNodeV2`, `loopNodeV2`) | S | 4 |
| **Flow: Wait** | Durable timer/webhook suspension | **partial** | `src/lib/nodes/v2/builtins/flow.ts` (`waitNodeV2` uses in-memory `setTimeout`, max 30s; not durable across restarts) | M | 4 |
| **Flow: Filter, Aggregate, Split Out, Stop & Error** | Dedicated data-shaping & error-stop flow nodes | **missing** | Not implemented in `src/lib/nodes/v2/builtins/` | S | 4 |
| **Flow: Sub-workflow** | `Execute Sub-workflow` node with input/output contract | **missing** | Not implemented | M | 4 |
| **Data: Expressions (`$json`, `$node`)** | AST/sandboxed `{{ }}` with `$json`, `$node`, `$input.all()` | **done** | `src/lib/node-platform/expression-engine/index.ts`, `expression-engine.test.ts` | S | 5 |
| **Data: Set Node & Binary Data** | `Set` field mapper + binary file attachments | **partial** | `setFieldsNode` in `src/lib/runtime/nodes/core-nodes.ts`; `IBinaryRef` typed in `src/lib/nodes/v2/types.ts` + `StorageProvider`, not wired in NDV | M | 4 |
| **Data: Pinned Data** | Dev-only `pinData` in NDV, ignored on live triggers | **partial** | Server guard in `src/lib/engine/v2/dag-executor.ts` (`resolvePinnedDataForNode`) + 3-pane NDV UI (`NodeInspectorModal.tsx`); Playwright E2E timed out on Pin Data click | S | 4 |
| **Data: Mapping UI** | 3-pane NDV (Input Table/JSON/Schema \| Params \| Output) | **partial** | `src/components/studio/NodeInspectorModal.tsx` (3-pane UI built; drag-drop field mapping missing) | M | 5 |
| **Code Node (Sandboxed)** | Isolated JS runner, no fs/network/env, CPU/mem caps | **partial** | `src/lib/security/code-sandbox.ts` + `code.ts` tested in Vitest, but breaks `next build` when imported into client `UniversalNodePickerModal` | S | 5 |
| **Execution: Retry/Backoff, Continue-on-Fail, Timeout, Cancel** | Per-node retry w/ exponential backoff, `onError`, timeout, AbortSignal | **done** | `src/lib/engine/v2/dag-executor.ts`, `engine-v2.test.ts` (7/7 tests passing) | S | 5 |
| **Execution: Concurrency, Idempotency, DLQ** | Per-org concurrency caps, idempotency keys, dead-letter queue | **done** | `src/lib/engine/v2/worker-queue.ts`, `idempotency.ts` | S | 5 |
| **Execution: Resume from Failed Node** | Replay execution from failed step using saved state | **partial** | `startFromNodeId` supported in `dag-executor.ts`; not wired to `/executions` UI | M | 4 |
| **Execution: History, Per-Node Inspection, Pruning** | Durable DB history, per-node I/O, 30-day pruning | **partial** | `/executions` uses client `appStore`; DB tables exist (`executions`, `node_executions`) + pruning doc (`docs/ops/BACKUP_AND_PRUNING.md`), no automated cron | M | 4 |
| **Credentials: Encrypted Store, OAuth2, Test, Sharing** | AES-256-GCM vault, OAuth2 PKCE + refresh lock, test connection | **partial** | `credential-broker.ts`, `/api/v1/oauth/google/*`, `GoogleWorkspaceCard.tsx` (client `appStore` vault still coexists with DB vault) | M | 5 |
| **Lifecycle: Draft/Published, Versions, Rollback, Import/Export** | Versioned workflows, rollback, JSON import/export, tags | **partial** | `VersionHistoryDrawer.tsx`, `CanvasHeader.tsx`, JSON import/export in `WorkflowCanvas.tsx`; tags & DB-backed publish pending | M | 4 |
| **Teams: Workspaces, RBAC, SSO, Audit Log, API Keys, REST API** | Multi-tenant RBAC, SAML/SSO, audit log, scoped API keys | **partial** | RLS SQL (`0001`, `0002`), `auth-guard.ts`, `/api/v1/*` AuthN/RBAC, `/developers/api-keys`; SSO/SAML missing; `app-store.ts` presets | M | 4 |
| **Scale/Ops: Queue Mode, Workers, Docker/Helm, Metrics, Health, Backups** | Dedicated worker process + BullMQ/Postgres, Helm, OTel, probes | **partial** | `Dockerfile`, `docker-compose.yml`, `/api/health`, `/api/ready`, `metrics.ts`; missing standalone worker entrypoint & Helm chart | M | 4 |
| **AI: Agent (Tools & Memory), pgvector RAG, MCP** | Tool-calling AI agent, pgvector RAG, MCP client & server | **partial** | `ovra.aiAgent` (`ai-agent.ts`), `knowledgeChunks` table in `schema.ts`, `AIAssistantDrawer.tsx`; missing live tool-loop, pgvector query node, and MCP client/server | L | 5 |
| **Connectors: Real vs Stub vs Claimed** | Live authenticated connectors with tests & docs | **partial** | 30 v2 nodes registered (`BUILTIN_NODES_V2`) with unit tests + fixtures; legacy `slack-node.ts`, `email-node.ts`, `google-sheets-node.ts`, `core-ai.ts` still have preview/mock fallbacks | L | 5 |
| **Community: Custom Node SDK, Docs, Changelog** | Public SDK, versioned docs, `CHANGELOG.md` | **partial** | `src/lib/nodes/v2/types.ts` + `schema.ts` + `docs/nodes/BUILTIN_NODES.md`; missing `CHANGELOG.md` & `docs/DECISIONS.md` | S | 3 |

---

## 3. OVRA Differentiators (To Protect & Strengthen)

1. **In-Canvas Sentence-to-Graph AI Assistant (`AIAssistantDrawer.tsx`):** Produces non-destructive `WorkflowPatch` diffs beside the active canvas without interrupting running executions. *Strengthen:* Connect to Gemini structured output + `v2NodeRegistry` schema so generated nodes are always valid v2 definitions.
2. **Zero-`eval()` Expression Engine (`src/lib/node-platform/expression-engine/index.ts`):** Pure-JS path/AST evaluator immune to `eval()` / `new Function()` / `__proto__` RCE. *Strengthen:* Add arithmetic/string helper functions without introducing `eval`.
3. **India-First Connectors & DPDP Rules 2025 (`india-connectors.ts`, `dpdp.ts`, `/api/v1/privacy/erasure`):** Native Razorpay HMAC-SHA256 webhooks, WhatsApp Business Cloud `X-Hub-Signature-256`, NPCI UPI intent generator, and DPDP PII redaction/erasure. *Strengthen:* Add GST e-Invoice / ONDC / Zoho Books nodes.
4. **TestLab Chaos & Resilience (`src/app/testlab/page.tsx`):** Interactive failure-injection and breakpoint testing UX. *Strengthen:* Wire TestLab steps to real `executeDAGWorkflow` runs instead of local UI state simulation.
5. **Workspace Presets (`General`, `SanjeevaniX`, `NayaMarg`, `Research`):** Domain-tailored workspaces in `app-store.ts`.

---

## 4. Marketing Claims vs. Code Reality

| Claim in Codebase | File & Line | Actual Code Reality | Recommended Action |
|---|---|---|---|
| `"60+ Native Enterprise Connectors"` | `src/components/landing/Arca3DHero.tsx:365-368` | 30 v2 nodes + 15 legacy manifests exist (many Google Workspace actions & core flow nodes, not 60+ third-party SaaS apps) | Update copy to accurate count (`"30+ Core & Workspace Nodes"` or `"Growing Connector Ecosystem"`) |
| `"Browse 40+ Templates"` | `src/components/landing/RobinProjectFolders.tsx:84` | `src/app/templates/page.tsx` contains **5** templates (`tpl_*`) | Update copy to `"Browse Production Templates"` until 40+ exist |
| `"uptime: 99.99%"` / `"14.4ms"` / `"Test Live DAG (14ms)"` | `src/components/landing/RobinProjectFolders.tsx:26`, `Arca3DHero.tsx:165`, `PlumbManifesto.tsx:124`, `LandingApiInspector.tsx:25` | Hardcoded UI strings/simulated hero animation; no SLA telemetry backing `99.99%` or `14ms` | Label hero widget clearly as an interactive preview and remove unverified `99.99%` / `14ms` SLA claims |
| `"100% Sovereign Indian Cloud"` | `src/components/landing/Arca3DHero.tsx:383-386` | App runs on Vercel/Supabase with configurable region; no regional pinning enforcement yet | Clarify as `"DPDP-Ready Architecture"` |

---

## 5. Prioritized Roadmap (P0 / P1 / P2) with Dependencies

### P0 — Build Integrity, Runtime Unification & Truthful Execution
1. **Fix `next build` client/server boundary (`code-sandbox.ts`):** Separate client-safe `NodeTypeDescription` metadata from server-only `execute()`/`code-sandbox.ts` imports so `pnpm build` passes cleanly. *(Unblocks all Studio/UI work)*
2. **Unify Canvas Execution onto `executeDAGWorkflow` + SSE (`RealtimeProvider`):** Replace `BoundedExecutionSimulator` mock/legacy branches with `executeDAGWorkflow` + `/api/v1/executions/[id]/events` SSE stream; remove `target="_blank"` & fix Playwright E2E (`studio.spec.ts`). *(Depends on P0.1)*
3. **Wire Flow Control Completeness (Slice 2):** Add `Filter`, `Aggregate`, `Split Out`, `Stop and Error`, `Execute Sub-workflow`, and `Error Trigger` nodes. *(Depends on P0.2)*
4. **Honest Marketing Copy Cleanup:** Replace unverified `"60+"`, `"40+ Templates"`, `"99.99%"`, and `"14ms"` claims on landing components. *(Independent)*

### P1 — Durable Scheduling, Persistence & Multi-Tenant Production
5. **Durable Cron Scheduler, Polling Runner & Form Trigger (Slice 3):** Persist schedules/cursors in PostgreSQL (`workflow_triggers`, `trigger_subscriptions`) and execute polling triggers (`gmailTrigger`, `googleSheetsTrigger`, etc.) via worker loop. *(Depends on P0.2)*
6. **DB-Backed Execution History, Resume-from-Node & Pruning (Slice 5):** Persist `executions`/`node_executions` in Postgres via `withTenantContext`, add UI for per-node I/O + resume from failed node + 30-day pruning cron. *(Depends on P0.2)*
7. **Live OAuth2 Token Refresh & Credentials Vault DB Sync (Slice 6):** Wire `refreshOAuthWithLock` into Google Workspace nodes and remove client-only `appStore` secret mocks. *(Depends on P0.2)*
8. **Standalone Queue Worker Process + BullMQ/Postgres & Helm (Slice 9):** Extract `worker.ts` entrypoint from `BoundedWorkerQueue`, add Redis/Postgres backend adapter + Helm chart. *(Depends on P1.5, P1.6)*

### P2 — AI Depth, Connector Ecosystem & Observability
9. **AI Layer (Slice 11):** Multi-step tool-calling loop in `ovra.aiAgent`, `pgvector` RAG ingestion/query nodes (`knowledgeChunks`), and MCP client/server endpoints. *(Depends on P0.3)*
10. **Top 20 Live Connectors (Slice 10):** Graduate remaining connectors (Slack, Notion, GitHub, Stripe, Telegram, Discord, Airtable, Postgres, MySQL, OpenAI, Anthropic, Shopify) to real auth + integration tests + docs, labeling unverified ones `beta`. *(Depends on P1.7)*
11. **Observability & Load/Backup Drills (Slices 12–13):** Prometheus `/metrics` endpoint, OpenTelemetry export, Sentry wiring, k6 load run report, and `pg_dump`/`pg_restore` drill verification. *(Depends on P1.8)*
