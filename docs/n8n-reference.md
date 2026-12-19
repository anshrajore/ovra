# n8n Architecture Reference (Public Docs Summary)

**Source:** `docs.n8n.io` (public documentation only; zero source code copied or ported).

---

## 1. Item Data Format & Lineage
Every connection between nodes carries `INodeExecutionData[]`:
- **`json`**: Structured key-value payload (`Record<string, unknown>`). Every item wraps fields inside `json`.
- **`binary`**: Optional map of attachment metadata + storage/base64 reference (`mimeType`, `fileName`, `fileExtension`, `data`).
- **`pairedItem`**: Item-linking pointer (`{ item: number, input?: number }`) tracking which upstream input item produced each output item—essential for error attribution and multi-branch `Merge` lineage.

## 2. Expression Language (`{{ ... }}`)
- **`$json`**: Current item's `json` object (`{{ $json.email }}`, `{{ $json['First Name'] }}`).
- **`$("NodeName")` / `$node`**: Cross-node accessors: `.item.json`, `.first().json`, `.last().json`, `.all()`.
- **`$input` / `$binary` / `$env`**: Input helpers (`$input.all()`), binary metadata, and allowed environment variables.

## 3. Node Types & Authoring Styles
- **Declarative nodes**: JSON/TS metadata (`requestDefaults`, `properties`, `displayOptions` with `@version`/`@feature`, `routing` -> HTTP requests). Recommended for conventional REST APIs.
- **Programmatic / Trigger nodes**: Implement `execute()`, `webhook()` (returns `workflowData` + `webhookResponse`), or `poll()` (persists cursor in workflow static data).
- **Versioning**: Saved workflows pin their `nodeVersion`; new nodes default to `defaultVersion` / latest.

## 4. Credentials & OAuth2
- Credentials are encrypted at rest, scoped per node via `credentials: [{ name, required }]`, and injected at execution time without exposing plaintext to the client.
- Supports OAuth2 authorization code + refresh token rotation, API key/Bearer/Basic, and a "Test connection" hook.

## 5. Execution Lifecycle, Error Workflows & Sub-Workflows
- **Lifecycle**: `new` → `running` → `waiting` (timers/webhooks/approvals) → `success` | `failed` | `canceled`.
- **Per-Node Policies**: Retry on fail (max tries, wait interval, backoff), `onError` (`stopWorkflow`, `continueRegularOutput`, `continueErrorOutput`), and execution timeout.
- **Error Workflows**: Unhandled workflow failures invoke a configured Error Workflow via an `Error Trigger` node with execution metadata and stack/error context.
- **Sub-Workflows**: Reusable modular workflows called via `Execute Sub-workflow`; in queue mode they execute in the parent worker's context unless dispatched independently.

## 6. Pinned Data, Versioning & Queue Mode
- **Pinned Data (`pinData`)**: Freezes sample output on a node for iterative dev/manual testing. **Strictly ignored in production/live trigger runs.**
- **Workflow Versioning**: Tracks draft vs published/active revisions with restore/rollback; production deploys drain workers to avoid version drift.
- **Queue Mode (`EXECUTIONS_MODE=queue`)**: Main web/API process enqueues execution jobs to Redis/BullMQ; stateless worker processes dequeue, run DAGs, and stream lifecycle events (`started`, `success`, `failed`, `cancelled`).

## 7. Editor UX (NDV)
- **3-Pane Node Details View (NDV)**: `INPUT` (Table / JSON / Schema + item pager) | `PARAMETERS` (dynamic schema + expression editor + credential selector + `Test step`) | `OUTPUT` (Table / JSON / Schema + `Pin Data`).
- Supports partial execution from any node, undo/redo, copy/paste, and keyboard shortcuts.
