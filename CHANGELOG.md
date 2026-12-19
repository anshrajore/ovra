# Changelog

## 2026-12-19

- **Blank-First Canvas & Store:** Removed pre-added `core.webhook` from `appStore.createWorkflow` and pre-added `core.manual_trigger` from `WorkflowCanvas.handleCreateBlankWorkflow` so new workflows always start empty.
- **Google Workspace Full Suite (24 Nodes & Triggers):** Added `ovra.googleVault`, `ovra.googleGroupsSettings`, `ovra.googleAppsScript`, `ovra.googleFormsTrigger`, `ovra.googleChatTrigger`, `ovra.googleTasksTrigger`, plus `clear` and `getMetadata` operations on `ovra.googleSheets`.
- **Direct Google Workspace OAuth2 PKCE:** Added `/api/v1/oauth/google/spreadsheets` dynamic spreadsheet/sheet discovery endpoint and mounted `GoogleWorkspaceCard` on `/integrations` and `/credentials`.
- **Client/Server Isolation Fix:** Introduced browser-safe `BUILTIN_NODE_CATALOG_V2` (`src/lib/nodes/v2/builtins/catalog.ts`) so client bundles never import `child_process`.
- **Tests & Security:** Added unit tests for Google Workspace operations, polling triggers, India-first connectors, flow nodes, versioning, blank-first store invariants, OAuth2 PKCE, and isolated code sandbox.
