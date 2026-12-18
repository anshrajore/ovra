-- Migration 0002: Standardize app.current_tenant_id GUC & Execution History Indexes
-- Up Migration

CREATE OR REPLACE FUNCTION public.current_ovra_workspace()
RETURNS uuid
LANGUAGE sql
STABLE
AS $$
  SELECT COALESCE(
    NULLIF(current_setting('app.current_tenant_id', true), '')::uuid,
    NULLIF(current_setting('ovra.workspace_id', true), '')::uuid
  );
$$;

CREATE INDEX IF NOT EXISTS idx_executions_ws_started
  ON public.executions (workspace_id, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_node_executions_exec_id
  ON public.node_executions (execution_id, started_at ASC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_ws_created
  ON public.audit_logs (workspace_id, created_at DESC);

-- Down Migration (for rollback verification):
-- DROP INDEX IF EXISTS idx_audit_logs_ws_created;
-- DROP INDEX IF EXISTS idx_node_executions_exec_id;
-- DROP INDEX IF EXISTS idx_executions_ws_started;
