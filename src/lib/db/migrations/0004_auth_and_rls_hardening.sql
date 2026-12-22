-- Migration 0004: Enable RLS & tenant-isolation policies on Phase 2/3 tables
-- Covers execution_jobs, execution_idempotency_keys, and trigger_poll_cursors
-- added in 0003_durable_queue_and_triggers.sql.

ALTER TABLE public.execution_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.execution_idempotency_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.trigger_poll_cursors ENABLE ROW LEVEL SECURITY;

-- execution_jobs policies
DROP POLICY IF EXISTS "execution_jobs_select" ON public.execution_jobs;
CREATE POLICY "execution_jobs_select" ON public.execution_jobs
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "execution_jobs_insert" ON public.execution_jobs;
CREATE POLICY "execution_jobs_insert" ON public.execution_jobs
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id, 'operator'));

DROP POLICY IF EXISTS "execution_jobs_update" ON public.execution_jobs;
CREATE POLICY "execution_jobs_update" ON public.execution_jobs
  FOR UPDATE TO authenticated
  USING (public.is_workspace_member(workspace_id, 'operator'))
  WITH CHECK (public.is_workspace_member(workspace_id, 'operator'));

DROP POLICY IF EXISTS "execution_jobs_delete" ON public.execution_jobs;
CREATE POLICY "execution_jobs_delete" ON public.execution_jobs
  FOR DELETE TO authenticated
  USING (public.is_workspace_member(workspace_id, 'admin'));

-- execution_idempotency_keys policies
DROP POLICY IF EXISTS "execution_idempotency_keys_select" ON public.execution_idempotency_keys;
CREATE POLICY "execution_idempotency_keys_select" ON public.execution_idempotency_keys
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "execution_idempotency_keys_insert" ON public.execution_idempotency_keys;
CREATE POLICY "execution_idempotency_keys_insert" ON public.execution_idempotency_keys
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id, 'operator'));

DROP POLICY IF EXISTS "execution_idempotency_keys_delete" ON public.execution_idempotency_keys;
CREATE POLICY "execution_idempotency_keys_delete" ON public.execution_idempotency_keys
  FOR DELETE TO authenticated
  USING (public.is_workspace_member(workspace_id, 'admin'));

-- trigger_poll_cursors policies
DROP POLICY IF EXISTS "trigger_poll_cursors_select" ON public.trigger_poll_cursors;
CREATE POLICY "trigger_poll_cursors_select" ON public.trigger_poll_cursors
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "trigger_poll_cursors_insert" ON public.trigger_poll_cursors;
CREATE POLICY "trigger_poll_cursors_insert" ON public.trigger_poll_cursors
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id, 'editor'));

DROP POLICY IF EXISTS "trigger_poll_cursors_update" ON public.trigger_poll_cursors;
CREATE POLICY "trigger_poll_cursors_update" ON public.trigger_poll_cursors
  FOR UPDATE TO authenticated
  USING (public.is_workspace_member(workspace_id, 'editor'))
  WITH CHECK (public.is_workspace_member(workspace_id, 'editor'));

DROP POLICY IF EXISTS "trigger_poll_cursors_delete" ON public.trigger_poll_cursors;
CREATE POLICY "trigger_poll_cursors_delete" ON public.trigger_poll_cursors
  FOR DELETE TO authenticated
  USING (public.is_workspace_member(workspace_id, 'admin'));

-- Down Migration:
-- ALTER TABLE public.trigger_poll_cursors DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE public.execution_idempotency_keys DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE public.execution_jobs DISABLE ROW LEVEL SECURITY;
