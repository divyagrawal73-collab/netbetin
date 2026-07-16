import pool from '../database/db';

export interface AuditLog {
  userId: number;
  action: string;
  resource: string;
  resourceId?: number;
  details?: Record<string, any>;
  ip?: string;
  userAgent?: string;
}

export async function createAuditLog(log: AuditLog): Promise<void> {
  try {
    await pool.query(
      `INSERT INTO audit_logs (user_id, action, resource, resource_id, details, ip, user_agent, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
      [
        log.userId,
        log.action,
        log.resource,
        log.resourceId || null,
        log.details ? JSON.stringify(log.details) : null,
        log.ip || null,
        log.userAgent || null,
      ]
    );
  } catch (error) {
    console.error('[Audit] Failed to write log:', error);
  }
}

export async function getAuditLogs(
  filters: { userId?: number; action?: string; resource?: string; limit?: number } = {}
): Promise<any[]> {
  const conditions: string[] = [];
  const values: any[] = [];
  let paramIndex = 1;

  if (filters.userId) {
    conditions.push(`user_id = $${paramIndex++}`);
    values.push(filters.userId);
  }
  if (filters.action) {
    conditions.push(`action = $${paramIndex++}`);
    values.push(filters.action);
  }
  if (filters.resource) {
    conditions.push(`resource = $${paramIndex++}`);
    values.push(filters.resource);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const limit = filters.limit || 100;

  const result = await pool.query(
    `SELECT * FROM audit_logs ${where} ORDER BY created_at DESC LIMIT $${paramIndex}`,
    [...values, limit]
  );
  return result.rows;
}
