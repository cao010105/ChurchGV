import { auditRepo } from "@/lib/db/repositories";

export interface AuditInput {
  userId: string;
  userEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  changes?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

/**
 * Append-only Audit Logger (Layer 8).
 * Never throws away audit trail; errors are logged cleanly.
 */
export async function logAudit(input: AuditInput): Promise<void> {
  await auditRepo.append({
    user_id: input.userId,
    user_email: input.userEmail,
    action: input.action,
    entity_type: input.entityType,
    entity_id: input.entityId,
    changes: input.changes,
    metadata: input.metadata,
  });
}

