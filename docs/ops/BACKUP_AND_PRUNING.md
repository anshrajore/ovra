# Database Pruning Policy & Backup/Restore Drill

## Execution Data Pruning Policy
- **Hot Retention:** 30 days in `executions`, `node_executions`, and `execution_events`.
- **Cold Offload:** Payloads >64 KiB are offloaded to `StorageProvider` (`execution_payload_refs`).
- **Scheduled Pruning:**
  ```sql
  DELETE FROM public.executions
  WHERE started_at < NOW() - INTERVAL '30 days'
    AND status IN ('SUCCESS', 'FAILED', 'CANCELED');
  ```

## Backup & Restore Drill
1. Snapshot: `pg_dump --format=custom --no-owner "$DATABASE_URL" > ovra_backup.dump`
2. Verify restore into isolated staging DB: `pg_restore --clean --if-exists -d "$STAGING_DATABASE_URL" ovra_backup.dump`
3. Run `SELECT COUNT(*) FROM public.workflows;` and `GET /api/ready` to confirm readiness.
