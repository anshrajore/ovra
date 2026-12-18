import { drizzle } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import postgres from "postgres";
import * as schema from "./schema";

const connectionString = process.env.DATABASE_URL || process.env.SUPABASE_DB_URL;

// Reusable SQL client for serverless environments
export const client = connectionString
  ? postgres(connectionString, { max: 10, idle_timeout: 20, connect_timeout: 2 })
  : null;

export const db = client ? drizzle(client, { schema }) : null;

/**
 * Execute a query within tenant-isolated Row-Level Security context.
 * Sets transaction-local variables `app.current_tenant_id`, `ovra.workspace_id`, and `ovra.user_id`.
 */
export async function withTenantContext<T>(
  workspaceId: string,
  userId?: string | ((tx: unknown) => Promise<T>),
  callback?: (tx: unknown) => Promise<T>
): Promise<T> {
  const cb = typeof userId === "function" ? userId : callback;
  const resolvedUserId = typeof userId === "string" ? userId : "";

  if (!cb) {
    throw new Error("withTenantContext requires a callback");
  }

  if (!db || !client) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("DATABASE_UNCONFIGURED: Refusing tenant query without PostgreSQL connection in production.");
    }
    return await cb(null);
  }

  return await db.transaction(async (tx) => {
    await tx.execute(
      sql`SELECT set_config('app.current_tenant_id', ${workspaceId}, true)`
    );
    await tx.execute(
      sql`SELECT set_config('ovra.workspace_id', ${workspaceId}, true)`
    );
    if (resolvedUserId) {
      await tx.execute(
        sql`SELECT set_config('ovra.user_id', ${resolvedUserId}, true)`
      );
    }
    return await cb(tx);
  });
}
