# OVRA Competitor Benchmark (`BENCHMARK.md`)

**Date:** 2026-12-18  
**Baseline:** OVRA `main` @ `c2cd4e1` (verified against `AUDIT.md`)  
**Competitors:** n8n, Zapier, Make, Activepieces, Windmill, Pipedream

---

## 1. Official Documentation Sources Cited

- **n8n:** [Node Creation Overview (Declarative vs Programmatic)](https://docs.n8n.io/integrations/creating-nodes/build/reference/node-base-files/), [Node Versioning](https://docs.n8n.io/integrations/creating-nodes/build/reference/node-versioning/), [Queue Mode](https://docs.n8n.io/hosting/scaling/queue-mode/), [Data Pinning](https://docs.n8n.io/data/data-pinning/), [Error Workflows](https://docs.n8n.io/flow-logic/error-handling/)
- **Zapier:** [Zapier Platform CLI](https://platform.zapier.com/cli_docs/docs), [Error Handling](https://platform.zapier.com/cli_docs/error-handling), [Pricing](https://zapier.com/pricing)
- **Make:** [Help Center & Scenarios](https://www.make.com/en/help/get-started/get-started-guide), [Error Handling Overview](https://www.make.com/en/help/errors/how-to-handle-errors-in-make/overview-of-error-handling-in-make), [Tools / Routers](https://www.make.com/en/help/tools/about-tools)
- **Activepieces:** [Architecture & Engine/Worker/Pieces](https://www.activepieces.com/docs/about/architecture), [Sandboxing & `AP_EXECUTION_MODE`](https://www.activepieces.com/docs/install/configuration/environment-variables), [Security](https://www.activepieces.com/docs/security/overview)
- **Windmill:** [Flows & DAGs](https://www.windmill.dev/docs/flows/flow_editor), [Workers & Queues](https://www.windmill.dev/docs/core_concepts/worker_groups), [Sandboxes (`nsjail`)](https://www.windmill.dev/docs/advanced/sandboxes), [RBAC](https://www.windmill.dev/docs/core_concepts/roles_and_permissions)
- **Pipedream:** [Component API](https://pipedream.com/docs/components/), [Sources & Actions](https://pipedream.com/docs/components/api/), [Concurrency & Throttling](https://pipedream.com/docs/workflows/settings/#concurrency-and-throttling), [VPCs](https://pipedream.com/docs/workflows/settings/#virtual-private-clouds-vpcs), [Managed Auth](https://pipedream.com/docs/connected-accounts/)

---

## 2. Six-Dimension Comparison

### 1. Node Authoring Model, Versioning & Community Nodes
- **n8n:** Declarative JSON/routing (`requestDefaults`, `routing`, `displayOptions`) for REST APIs + Programmatic (`execute`, `webhook`, `poll`) for complex logic; light (`version: [1, 2]`) & full versioning (`defaultVersion`); npm community nodes.
- **Zapier:** CLI schema (`inputFields` + `z.request()`) with `skipThrowForStatus` and `z.errors`; versioned apps via `zapier push`.
- **Make:** App modules (Triggers, Actions, Searches, Instant Triggers) built via Make Apps SDK; versioned modules.
- **Activepieces:** TypeScript "Pieces" (`packages/pieces`) with typed props, actions, and triggers; npm-packaged pieces.
- **Windmill:** Code-first scripts (TS, Python, Go, SQL, Bash) auto-wrapped as DAG steps + Workflows-as-Code; git/hub versioning.
- **Pipedream:** Node.js Component API (`props`, `type: 'action' | 'source'`, `this.$emit()`) with zero-`package.json` npm imports; registry publishing.
- **OVRA (Current):** Split between `OVRANodeDefinition` (`node-platform/`) and `OVRANodeExecutor` (`runtime/`). No declarative `routing` compiler, no Zod startup validation, no node version pinning.

### 2. Editor UX
- **n8n:** 3-pane NDV (Input Table/JSON/Schema | Parameters + Expression Editor `$json`, `$input.all()`, `$node["Name"].json`, `$env` | Output + Pin Data), partial execution from any node, undo/redo, keyboard shortcuts.
- **Zapier / Make:** Form-based step inspector (Zapier) or floating bubble inspector + router/filter branches (Make); bundle history inspector.
- **Activepieces / Windmill / Pipedream:** Side-drawer step inspector with sample/test-step output, variable picker, and code editor.
- **OVRA (Current):** `@xyflow/react` canvas with undo/redo, `In-Canvas AIAssistantDrawer` (differentiator), `BlankCanvasState`, `CodeModal`. **Missing:** 3-pane NDV, item pager, schema view, expression autocomplete (`$json`/`$input.all()`/`$node`), copy/paste nodes, and zero-new-tab enforcement (`target="_blank"` still in `Header.tsx` & `integrations/page.tsx`).

### 3. Execution Engine
- **n8n:** Redis + BullMQ queue mode (`N8N_EXECUTIONS_MODE=queue`), per-item `pairedItem` lineage, partial execution, retry with backoff, Error Workflows, concurrency limits.
- **Activepieces:** Redis + BullMQ workers, durable replay on crash, worker concurrency caps.
- **Windmill:** PostgreSQL-backed job queue, worker groups/tags, DAG state machine, durable sleep/approvals, ~20ms step transitions.
- **Make:** Bundle-based execution with Resume / Break (retry) / Ignore / Commit / Rollback error handlers.
- **Pipedream:** Serverless event queues, fixed-window throttling, concurrency caps, `this.$emit()` dedup.
- **OVRA (Current):** `OVRAItem` + `pairedItem` types exist in `runtime/types.ts`, and `QueueRunnerImpl` exists in `queue-runner.ts`, **but** execution runs inline in-memory without Redis/pg-boss, lacks partial execution, lacks dead-letter/error workflows, lacks webhook signature/replay verification, and lacks an isolated Code node runner.

### 4. Security
- **n8n / Activepieces / Windmill:** Encrypted credentials at rest; Activepieces supports `isolated-vm` (`SANDBOX_CODE_ONLY`) & `nsjail`/Linux namespaces (`SANDBOX_PROCESS`); Windmill uses `nsjail` + RBAC + ACLs + SAML/SCIM + audit logs; Pipedream offers isolated VPCs with static egress IPs.
- **OVRA (Current):** Has AES-256-GCM envelope encryption design in `credential-broker.ts` and SQL RLS policies in `0001_ovra_rls_policies.sql`, **but** has critical gaps: unauthenticated `/api/v1/*` routes, unverified webhook signatures, hardcoded fallback KEK, incomplete SSRF guard (no DNS rebinding/IPv4-mapped IPv6/redirect header stripping), and `withTenantContext` silent `null` fallback.

### 5. Observability
- **n8n / Windmill / Activepieces:** Structured logs with execution IDs, Prometheus/OTel metrics, health/readiness probes, execution history retention/pruning, Sentry integration.
- **OVRA (Current):** Basic `console.log`/`warn`/`error` and in-memory `executionHistoryStore` / `RealtimeProvider`. Missing OTel traces, metrics, Sentry, `/api/health` + `/api/ready` probes, and DB execution pruning policy.

### 6. Pricing / Self-Host & India Fit
- **Competitors:** n8n (fair-code, self-host + cloud), Activepieces (MIT/EE, Docker), Windmill (AGPLv3/EE, Docker/k8s), Zapier/Make/Pipedream (SaaS-only or enterprise). None prioritize Indian compliance/connectors natively out-of-the-box.
- **OVRA Differentiators to Protect:**
  1. **India-first connectors & compliance:** WhatsApp Business Cloud, Razorpay (HMAC-SHA256 webhooks), UPI, GST workflows, DPDP Rules 2025 (PII redaction, consent/erasure, breach runbook).
  2. **Voice / AI-agent-native nodes:** In-canvas `AIAssistantDrawer` with non-destructive `WorkflowPatch` diffs + tool-calling AI Agent nodes.
  3. **Workspace presets:** `SanjeevaniX`, `NayaMarg`, `Research`, `General`.

---

## 3. Feature-Parity Matrix

| Capability | OVRA Status | n8n | Activepieces | Windmill | Make | Zapier | Pipedream |
|---|---|---|---|---|---|---|---|
| Declarative + Programmatic Node SDK | **Partial** (split contracts) | Have | Have | Code-first | Have | Have | Have |
| Node Versioning & Pinning | **Missing** | Have | Partial | Have | Have | Have | Have |
| 3-Pane NDV (Input \| Params \| Output) | **Missing** | Have | Partial | Partial | Partial | Partial | Partial |
| Expression Sandbox (`$json`, `$node`) | **Partial** (`{{path}}` only) | Have | Have | Code | Have | Partial | Code |
| Pin Data (Dev-only, Live-safe) | **Missing** | Have | Partial | Have | Partial | Partial | Partial |
| Queue-Backed Workers (Redis / Postgres) | **Missing** (in-mem stub) | Have | Have | Have | SaaS | SaaS | SaaS |
| Partial Execution & Continue-on-Fail | **Partial** (`onError` only) | Have | Partial | Have | Have | Partial | Partial |
| Isolated Code Runner (`isolated-vm`/nsjail) | **Missing** | Have | Have | Have | Missing | Have | Have |
| Tenant RLS + AuthN/RBAC on All APIs | **Partial** (SQL exists, APIs open) | Have | Have | Have | SaaS | SaaS | SaaS |
| Envelope Encryption (KMS/KEK, no fallback) | **Partial** (has fallback KEK) | Have | Have | Have | SaaS | SaaS | SaaS |
| Full SSRF Guard (DNS + Redirects + IPv6) | **Partial** (prefix check only) | Partial | Have | Partial | SaaS | SaaS | VPC |
| Zero-New-Tab Studio | **Partial** (2 violations) | Have | Have | Have | Have | Have | Have |
| India-First (WhatsApp, Razorpay, UPI, DPDP) | **Partial** (to harden) | Partial | Partial | Missing | Partial | Partial | Partial |
| In-Canvas AI Patch Assistant | **Better** (`AIAssistantDrawer`) | Have | Partial | Have | Partial | Partial | Partial |

---

## 4. Ranked Gap List (Impact × Effort)

| Rank | Gap | Impact (1–5) | Effort (1–5) | Score (I×(6−E)) | Target Phase |
|---|---|---|---|---|---|
| 1 | Enforce AuthN/RBAC + `withTenantContext` on all `/api/v1/*` routes & remove hardcoded KEK fallback | 5 | 2 | **20** | Phase 4 |
| 2 | Real Webhook HMAC-SHA256 verification (Razorpay, WhatsApp), replay protection, 413/429 | 5 | 2 | **20** | Phase 2 / 4 |
| 3 | Fix `tsc --noEmit` errors, add ESLint config (`no-target-blank` rule), wire `pnpm test` | 5 | 1 | **25** | Phase 1 / 3 |
| 4 | Harden SSRF guard (DNS resolution pinning, IPv4-mapped IPv6, decimal/octal, manual redirect + header strip) | 5 | 2 | **20** | Phase 4 |
| 5 | Unify `NodeDefinition` registry (declarative routing + programmatic/trigger + Zod + versioning) | 5 | 4 | **10** | Phase 1 |
| 6 | Queue-backed workers (BullMQ/Redis or pg-boss) + concurrency caps + DLQ + Error Workflow | 5 | 4 | **10** | Phase 2 |
| 7 | 3-Pane NDV (`INPUT` \| `PARAMETERS` \| `OUTPUT`) + Expression Editor (`$json`, `$input.all()`, `$node`, `$env`) + Pin Data | 5 | 4 | **10** | Phase 3 |
| 8 | Isolated Code node runner (worker process / `isolated-vm` / Deno, zero network/env) | 4 | 3 | **12** | Phase 2 |
| 9 | Built-in India-first & core nodes (18 nodes w/ unit tests, fixtures, docs) | 5 | 5 | **5** | Phase 1 |
| 10 | Observability (OTel, Sentry, health/ready), k6 load test, Docker self-host, DPDP erasure/audit | 4 | 4 | **8** | Phase 5 |
