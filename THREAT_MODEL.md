# OVRA Threat Model (`THREAT_MODEL.md`)

**Methodology:** STRIDE across the 6 critical execution and data-plane surfaces.  
**Compliance Baseline:** India DPDP Rules 2025 + Multi-Tenant SaaS Isolation.

---

## 1. STRIDE Analysis by Surface

| Surface | Threat (STRIDE) | Attack Vector | Mitigation Control | Verification |
|---|---|---|---|---|
| **Webhook Ingestion** (`/api/v1/webhooks/[triggerId]`) | **S**poofing, **R**epudiation, **D**oS | Forged Razorpay/WhatsApp events; replay attacks; >1MB payload floods | Constant-time HMAC-SHA256 (`X-Razorpay-Signature`, `X-Hub-Signature-256`, `X-OVRA-Signature`); 300s timestamp replay window; `413` body cap (1 MiB); `429` sliding-window rate limit; idempotency dedup | `engine-v2.test.ts` |
| **Credential Broker** (`src/lib/security/credential-broker.ts`, `/api/v1/credentials`) | **I**nformation Disclosure, **E**levation of Privilege | Hardcoded KEK fallback; plaintext secret returned in API responses; cross-tenant credential read; OAuth refresh race | AES-256-GCM envelope encryption (per-credential DEK + KEK rotation); fail-fast if `OVRA_CREDENTIAL_KEK` unset in prod; maskedKey-only responses; OAuth2 refresh mutex; AuthN/RBAC + RLS | `tenant-isolation.test.ts` |
| **Expression Engine** (`src/lib/node-platform/expression-engine/index.ts`) | **T**ampering, **E**levation of Privilege | Prototype pollution (`__proto__`), constructor escape (`constructor.constructor`), `process.env` / `require` leak | Zero `eval()`/`new Function()`; `hasOwnProperty` + `FORBIDDEN_KEYS` + `FORBIDDEN_TOKENS` AST/path guard; explicit `$env` allowlist | `expression-engine.test.ts` |
| **Code Node** (`src/lib/security/code-sandbox.ts`) | **E**levation of Privilege, **I**nformation Disclosure, **D**oS | In-process `vm2` escape; reading `process.env` secrets; outbound metadata SSRF; infinite loop OOM | Isolated child process (`env: { NODE_ENV: "production" }`, zero secrets); `vm.createContext` with `codeGeneration: { strings: false, wasm: false }`; `--max-old-space-size=64`; SIGKILL timeout; zero network | `engine-v2.test.ts` |
| **HTTP Request / Outbound Fetch** (`src/lib/runtime/http-transport.ts`) | **I**nformation Disclosure (SSRF), **T**ampering | DNS rebinding to `127.0.0.1`/`169.254.169.254`; IPv4-mapped IPv6 (`::ffff:127.0.0.1`); decimal/octal IPs; 302 redirect to metadata; leaking `Authorization` across origins | `validateIpAddress` for IPv4/IPv6/mapped-v6/decimal/octal; `dns.lookup({ all: true })` validation before connect; `redirect: "manual"` with hop-by-hop re-validation + cross-origin auth header stripping; response byte cap | `ssrf-guard.test.ts` |
| **Realtime & Studio** (`/api/v1/executions/[id]/events`, `/studio`) | **I**nformation Disclosure, **S**poofing | Cross-tenant SSE subscription; `target="_blank"` tabnabbing / OAuth popup hijacking; PII in logs | Org/workspace-scoped auth check; ESLint + Playwright zero-new-tab ban; DPDP PII redaction in structured logs | `zero-new-tab.spec.ts` |

---

## 2. DPDP Rules 2025 Controls

- **PII Classification & Redaction:** Emails, Indian phone numbers (`+91...`), PAN, Aadhaar, and bearer tokens are automatically masked in structured logs via `redactPII()`.
- **Data Principal Rights (Retention & Erasure):** `POST /api/v1/privacy/erasure` + `GET /api/v1/privacy/export` scoped to authenticated user/workspace with immutable audit log entry.
- **Breach Notification Runbook:** Documented in `docs/security/DPDP_BREACH_RUNBOOK.md` (72-hour CERT-In / Data Protection Board notification SLA).
