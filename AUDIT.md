# OVRA Repository Reality Audit (`AUDIT.md`)

**Repository:** `/Users/anshrajore/.gemini/antigravity/scratch/ovra`  
**Branch / HEAD:** `main` @ `c2cd4e1`  
**Audit Date:** 2026-12-18  
**Method:** Direct source inspection and CLI verification (read-only pass; no application code modified).

---

## 1. Architecture Map

| Layer | Key Files | Current State & Notes |
|---|---|---|
| **App & Routes (Next.js 15 App Router, React 19)** | `src/app/page.tsx`, `src/app/studio/page.tsx`, `src/app/workflows/page.tsx`, `src/app/executions/page.tsx`, `src/app/credentials/page.tsx`, `src/app/integrations/page.tsx`, `src/app/templates/page.tsx`, `src/app/ai-studio/page.tsx`, `src/app/testlab/page.tsx`, `src/app/developers/*` | 34 routes compile in `next build`. Landing page uses `#08090C` / `#2342FF` (note: prompt specifies preserving `#FAF5EE` landing page—currently `#FAF7F2` is used in Studio while `/` uses `#08090C`/`#2342FF`). |
| **Canvas & Studio UI (`@xyflow/react`)** | `src/components/studio/WorkflowCanvas.tsx`, `CanvasHeader.tsx`, `NodeInspectorModal.tsx`, `AIAssistantDrawer.tsx`, `AIStudioModal.tsx`, `BlankCanvasState.tsx`, `DynamicNodeConfigForm.tsx`, `InCanvasHttpInspector.tsx` | Single-pane `NodeInspectorModal` rather than a 3-pane NDV (Input \| Parameters \| Output). `AIAssistantDrawer` is docked in `studio/page.tsx`. |
| **Provider Interfaces (`src/lib/providers/`)** | `execution.ts` (`ExecutionProvider`), `realtime.ts` (`RealtimeProvider`), `database.ts` (`DatabaseProvider`), `credential.ts` (`CredentialProvider`), `storage.ts` (`StorageProvider`) | Clean TypeScript interfaces exist. `database.ts` has no concrete class export (only `withTenantContext` in `src/lib/db/index.ts`). |
| **Execution Engines (Split)** | `src/lib/simulator/engine.ts` (`BoundedExecutionSimulator`), `src/lib/runtime/engine.ts` (`OVRARuntimeEngine`), `src/lib/execution/queue-runner.ts` (`QueueRunnerImpl`) | Three separate execution paths exist. `WorkflowCanvas` calls `defaultExecutionProvider.executeWorkflowGraph(...)` from `simulator/engine.ts` directly in-browser/client-side or via API without a real BullMQ/pg-boss worker. |
| **Node Definitions (Split)** | `src/lib/node-platform/nodes/*` (15 nodes in `nodeRegistry`), `src/lib/runtime/nodes/*` (`core-nodes.ts`, `slack-node.ts`, `google-sheets-node.ts`, `email-node.ts`) | Two parallel, incompatible node contracts: `OVRANodeDefinition` (`node-platform/contracts/index.ts`) vs `OVRANodeExecutor` (`runtime/types.ts`). No Zod validation at registration; no n8n-style declarative `routing` compiler; no versioned node wrappers. |
| **Database & RLS (Drizzle + Postgres)** | `src/lib/db/index.ts`, `src/lib/db/schema.ts` (659 lines), `src/lib/db/migrations/0000_eminent_phantom_reporter.sql`, `0001_ovra_rls_policies.sql` | Comprehensive schema and RLS policies exist in SQL, using `ovra.workspace_id` / `ovra.user_id` GUCs. `withTenantContext` silently calls `cb(null)` when `DATABASE_URL` is absent. |
| **Client State** | `src/lib/store/app-store.ts`, `src/lib/store/use-app-store.ts` | Client-side in-memory store with presets (`Team Workspace`, `NayaMarg Engineering`, `Enterprise Cloud Ops`, `Personal Sandbox`). Note: `SanjeevaniX`, `Research`, `General` workspace presets requested in the spec are not currently in `initialWorkspaces`. |

---

## 2. Dead Code, Duplication & Architectural Drift

1. **Dual Node Platform vs Runtime Systems:**
   - `src/lib/node-platform/` defines `OVRANodeDefinition`, `NodeManifest`, and registers 15 nodes (`core-triggers.ts`, `core-logic.ts`, `core-data.ts`, `core-http.ts`, `core-ai.ts`, `core-comm.ts`, `core-apps.ts`).
   - `src/lib/runtime/` defines a *different* `OVRAItem` envelope + `OVRANodeExecutor` (`core-nodes.ts`, `slack-node.ts`, `google-sheets-node.ts`, `email-node.ts`).
   - `BoundedExecutionSimulator` (`src/lib/simulator/engine.ts`) hardcodes `if/else` branches for 7 `node.type` strings and only falls back to `nodeRegistry.getNode(node.type)` with `createMockExecutionContext`.
2. **Duplicate AI Studio Surfaces:**
   - `src/components/studio/AIStudioModal.tsx` is still imported and rendered inside `src/components/studio/WorkflowCanvas.tsx` (lines 860–865) even though `src/app/studio/page.tsx` now uses `AIAssistantDrawer`.
   - `src/app/ai-studio/page.tsx` still exists as a separate route.
3. **In-Memory Queue Stub:**
   - `src/lib/execution/queue-runner.ts` (`QueueRunnerImpl`) uses in-memory `Map<QueueName, QueueMessage[]>` and `activeExecutions` rather than persistent BullMQ/Redis or pg-boss; state is lost on serverless cold starts/restarts.
4. **Simulated Connector Fallbacks:**
   - `src/lib/node-platform/nodes/core-ai.ts:116-120` falls back to simulated responses on API failure.
   - `src/lib/runtime/nodes/email-node.ts:224`, `slack-node.ts:158`, and `google-sheets-node.ts:177` fall back to preview simulation when credentials/keys are absent.
5. **Stubbed API Routes:**
   - `src/app/api/v1/workflows/route.ts` returns hardcoded `data: []` on `GET` and does not persist to Postgres on `POST`.

---

## 3. Security Gaps (Verified from Source)

| Severity | Area | Finding & Exact Location |
|---|---|---|
| **CRITICAL** | Unauthenticated API Routes | `src/app/api/v1/credentials/route.ts`, `src/app/api/v1/workflows/route.ts`, `src/app/api/v1/executions/route.ts` do not verify Supabase Auth session/JWT or RBAC role. Any caller can pass an arbitrary `workspaceId` query/body param. |
| **CRITICAL** | Unverified Webhooks | `src/app/api/v1/webhooks/[triggerId]/route.ts:12` reads `x-ovra-signature` with fallback `"simulated_valid"` and **never verifies it**. It ignores `triggerId` lookup and always starts `initialWorkflow.id` in `"ws_team_workspace"`. No replay protection, no `413` body cap, no `429` rate limit. |
| **CRITICAL** | Hardcoded Fallback KEK | `src/lib/security/credential-broker.ts:46` falls back to `"ovra-default-master-kek-32-chars-long!"` if `OVRA_CREDENTIAL_KEK` and `SUPABASE_SERVICE_ROLE_KEY` are unset. |
| **HIGH** | Incomplete SSRF Defense | `src/lib/runtime/http-transport.ts:37-88` (`validateUrlEgress`) only performs string prefix checks on `parsed.hostname`. Missing: DNS resolution (`dns.lookup`) to defeat DNS rebinding, decimal/octal/hex IP checks, IPv4-mapped IPv6 (`::ffff:127.0.0.1`), IPv6 ULA (`fc00::/7`), redirect re-validation (`redirect: "manual"`), and stripping `Authorization`/`Cookie` on cross-origin redirects. |
| **HIGH** | Tenant Isolation Bypass Risk | `src/lib/db/index.ts:27-31` (`withTenantContext`) silently executes `cb(null)` if `db` is null. Also uses `ovra.workspace_id` rather than `app.current_tenant_id` (while `api/v1/credentials/route.ts:33` queries `db` directly without `withTenantContext`). |
| **HIGH** | `target="_blank"` Violations | `src/components/studio/Header.tsx:258` and `src/app/integrations/page.tsx:231` use `target="_blank"`, violating the zero-new-tab studio policy. |
| **MEDIUM** | Public Runtime Test Endpoint | `src/app/api/v1/test/runtime/route.ts` is exposed without environment/admin gating. |
| **MEDIUM** | Expression Engine Scope | `src/lib/node-platform/expression-engine/index.ts` safely avoids `eval()`, blocking `__proto__`/`constructor`/`prototype`, but only supports simple `{{path}}` dot-access—lacks `$json`, `$input.all()`, `$node["Name"].json`, `$env` scoping and fuzz tests. |

---

## 4. Missing Tests & Broken Verification Gates

1. **`pnpm lint` hangs interactively:** No `.eslintrc.*` or `eslint.config.*` exists in the repo, causing `next lint` to prompt interactively on stdin.
2. **`npx tsc --noEmit` fails (4 errors):**
   - `src/lib/runtime/__tests__/runtime-contracts.test.ts` lines `124, 210, 262, 398`: `Type '"published"' is not assignable to type '"active" | "draft" | "archived"'`.
3. **Missing `package.json` scripts & runners:** No `typecheck`, `test`, or `test:e2e` scripts; no Vitest/Jest or Playwright configuration.
4. **Missing Security & Contract Tests:**
   - Zero cross-tenant isolation tests (API + direct SQL RLS).
   - Zero SSRF redirect / DNS-rebinding / IPv4-mapped IPv6 tests.
   - Zero expression-engine fuzz/prototype-pollution tests.
   - Zero Pin Data live-trigger override prevention tests.
   - Zero Code node isolation/escape tests (no isolated Code node runner exists yet).
   - Zero zero-new-tab Playwright/ESLint enforcement tests.
