-- Phase 2 & 3: Durable PostgreSQL Queue, Worker Leases, Idempotency & Trigger Cursors

CREATE TABLE IF NOT EXISTS execution_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  execution_id uuid NOT NULL,
  workflow_id uuid NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  workflow_version integer NOT NULL DEFAULT 1,
  idempotency_key text,
  mode text NOT NULL DEFAULT 'manual',
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'QUEUED',
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 3,
  worker_id text,
  lease_expires_at timestamptz,
  last_heartbeat_at timestamptz,
  available_at timestamptz NOT NULL DEFAULT now(),
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_exec_jobs_status_avail ON execution_jobs(status, available_at);
CREATE INDEX IF NOT EXISTS idx_exec_jobs_ws ON execution_jobs(workspace_id);
CREATE UNIQUE INDEX IF NOT EXISTS uidx_exec_jobs_idempotency ON execution_jobs(workspace_id, idempotency_key);

CREATE TABLE IF NOT EXISTS execution_idempotency_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  idempotency_key text NOT NULL,
  node_id text NOT NULL,
  status text NOT NULL DEFAULT 'COMPLETED',
  result_payload jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uidx_exec_idem_ws_key_node ON execution_idempotency_keys(workspace_id, idempotency_key, node_id);

CREATE TABLE IF NOT EXISTS trigger_poll_cursors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  workflow_id uuid NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  node_id text NOT NULL,
  cursor_state jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_polled_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS uidx_trigger_cursor_wf_node ON trigger_poll_cursors(workflow_id, node_id);
