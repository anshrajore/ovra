# Changelog

## 2026-12-21

- **2nd Security Agent (Secret-Leak & Error Guardian):** Added `src/lib/security/secret-leak-guardian.ts`, `scripts/secret-leak-agent.mjs`, `.githooks/pre-commit`, `pnpm security:secrets`, and a dedicated `secret-leak-guardian` job in `.github/workflows/security.yml` to block exposed API keys, tracked `.env` files, and client-bundle server env leaks before commit/push.
- **102 Built-In `v2` Nodes:** Added 50 new Zod-validated declarative & programmatic nodes across Core Transforms (`Edit Fields`, `Date & Time`, `Crypto`, `Remove Duplicates`, `Sort`, `Limit`, `HTML Extract`, `Markdown`, `Summarize`, `No-Op`), CRM & PM (`Airtable`, `HubSpot`, `Salesforce`, `Pipedrive`, `Linear`, `Jira`, `Asana`, `Trello`, `ClickUp`, `Monday.com`, `Zendesk`, `Intercom`, `Typeform`, `Calendly`), Cloud/DevOps/Analytics (`GitLab`, `Dropbox`, `Box`, `PagerDuty`, `Sentry`, `Datadog`, `PostHog`, `Mixpanel`, `Figma`, `Vercel`, `Netlify`, `DigitalOcean`, `Todoist`, `Shopify`, `Twilio`, `SendGrid`, `Mailchimp`, `Cloudflare`, `Supabase`, `Pinecone`), Microsoft 365 (`Teams`, `Outlook`), and India Stack (`Zoho CRM`, `Cashfree`, `Freshdesk`, `Gupshup`).
- **Declarative Compiler:** Added `baseURL` tenant/subdomain placeholder interpolation (`{{subdomain}}`, `{{shopDomain}}`, `{{instanceHost}}`, etc.).

## 2026-12-19

- **Blank-First Canvas & Store:** Removed pre-added `core.webhook` from `appStore.createWorkflow` and pre-added `core.manual_trigger` from `WorkflowCanvas.handleCreateBlankWorkflow` so new workflows always start empty.
- **Google Workspace Full Suite (24 Nodes & Triggers):** Added `ovra.googleVault`, `ovra.googleGroupsSettings`, `ovra.googleAppsScript`, `ovra.googleFormsTrigger`, `ovra.googleChatTrigger`, `ovra.googleTasksTrigger`, plus `clear` and `getMetadata` operations on `ovra.googleSheets`.
- **Direct Google Workspace OAuth2 PKCE:** Added `/api/v1/oauth/google/spreadsheets` dynamic spreadsheet/sheet discovery endpoint and mounted `GoogleWorkspaceCard` on `/integrations` and `/credentials`.
- **Client/Server Isolation Fix:** Introduced browser-safe `BUILTIN_NODE_CATALOG_V2` (`src/lib/nodes/v2/builtins/catalog.ts`) so client bundles never import `child_process`.
- **Tests & Security:** Added unit tests for Google Workspace operations, polling triggers, India-first connectors, flow nodes, versioning, blank-first store invariants, OAuth2 PKCE, and isolated code sandbox.
