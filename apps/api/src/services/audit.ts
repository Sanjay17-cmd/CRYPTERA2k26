export interface AuditInput {
  actorId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  changes?: unknown;
  request?: Request;
}

export function randomId(): string {
  return crypto.randomUUID();
}

export async function writeAudit(db: D1Database, input: AuditInput): Promise<void> {
  const now = Date.now();
  await db
    .prepare(
      `INSERT INTO audit_logs
       (id, actor_id, action, entity_type, entity_id, changes_json, ip_address, user_agent, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      randomId(),
      input.actorId ?? null,
      input.action,
      input.entityType,
      input.entityId ?? null,
      input.changes === undefined ? null : JSON.stringify(input.changes),
      input.request?.headers.get("cf-connecting-ip") ?? input.request?.headers.get("x-forwarded-for") ?? null,
      input.request?.headers.get("user-agent") ?? null,
      now,
    )
    .run();
}
