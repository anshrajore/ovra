import { sql } from "drizzle-orm";
import { db, withTenantContext } from "../db";

/**
 * Core interface for data persistence and tenant-isolated operations.
 * Initial implementation: Drizzle ORM + Managed PostgreSQL
 */
export interface DatabaseProvider {
  withTenant<T>(
    workspaceId: string,
    callback: (db: unknown) => Promise<T>
  ): Promise<T>;
  healthCheck(): Promise<boolean>;
}

export class PostgresDatabaseProvider implements DatabaseProvider {
  public async withTenant<T>(
    workspaceId: string,
    callback: (tx: unknown) => Promise<T>
  ): Promise<T> {
    return withTenantContext(workspaceId, callback);
  }

  public async healthCheck(): Promise<boolean> {
    if (!db) return false;
    try {
      await db.execute(sql`SELECT 1`);
      return true;
    } catch {
      return false;
    }
  }
}

export const databaseProvider: DatabaseProvider = new PostgresDatabaseProvider();
