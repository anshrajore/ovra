-- Migration 0005: Phase 0.2 Unified Orchestrator, Worker Heartbeats & Persistent TestLab History

ALTER TABLE public.executions
  ADD COLUMN IF NOT EXISTS execution_mode text NOT NULL DEFAULT 'canvas_test',
  ADD COLUMN IF NOT EXISTS graph_hash text,
  ADD COLUMN IF NOT EXISTS worker_id text,
  ADD COLUMN IF NOT EXISTS initiated_by_user_id text,
  ADD COLUMN IF NOT EXISTS queued_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.execution_jobs
  ADD COLUMN IF NOT EXISTS priority integer NOT NULL DEFAULT 5;

CREATE INDEX IF NOT EXISTS idx_exec_jobs_priority_avail
  ON public.execution_jobs (status, priority ASC, available_at ASC);

CREATE TABLE IF NOT EXISTS public.worker_heartbeats (
  worker_id text PRIMARY KEY,
  status text NOT NULL DEFAULT 'ACTIVE',
  concurrency integer NOT NULL DEFAULT 4,
  active_jobs integer NOT NULL DEFAULT 0,
  processed_count integer NOT NULL DEFAULT 0,
  failed_count integer NOT NULL DEFAULT 0,
  last_heartbeat_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.test_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  execution_id text NOT NULL,
  workflow_id text,
  workflow_name text NOT NULL,
  workflow_version integer NOT NULL DEFAULT 1,
  mode text NOT NULL,
  scenario text NOT NULL DEFAULT 'normal',
  status text NOT NULL,
  passed boolean NOT NULL DEFAULT false,
  duration_ms integer NOT NULL DEFAULT 0,
  assertions jsonb NOT NULL DEFAULT '[]'::jsonb,
  logs jsonb NOT NULL DEFAULT '[]'::jsonb,
  result_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by_user_id text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_test_runs_ws_created
  ON public.test_runs (workspace_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.test_cases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  workflow_id text NOT NULL,
  name text NOT NULL,
  description text,
  mock_input jsonb NOT NULL DEFAULT '{}'::jsonb,
  assertions jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_test_cases_ws_wf
  ON public.test_cases (workspace_id, workflow_id);

-- Enable RLS on tenant-owned TestLab tables
ALTER TABLE public.test_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_cases ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "test_runs_select" ON public.test_runs;
CREATE POLICY "test_runs_select" ON public.test_runs
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "test_runs_insert" ON public.test_runs;
CREATE POLICY "test_runs_insert" ON public.test_runs
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id, 'operator'));

DROP POLICY IF EXISTS "test_cases_select" ON public.test_cases;
CREATE POLICY "test_cases_select" ON public.test_cases
  FOR SELECT TO authenticated
  USING (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "test_cases_insert" ON public.test_cases;
CREATE POLICY "test_cases_insert" ON public.test_cases
  FOR INSERT TO authenticated
  WITH CHECK (public.is_workspace_member(workspace_id, 'editor'));

DROP POLICY IF EXISTS "test_cases_delete" ON public.test_cases;
CREATE POLICY "test_cases_delete" ON public.test_cases
  FOR DELETE TO authenticated
  USING (public.is_workspace_member(workspace_id, 'admin'));
