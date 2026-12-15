import crypto from "crypto";
import { logAudit } from "@/lib/audit/logger";
import { getTableStore } from "@/lib/db";
import { SHEET_NAMES, type SheetName } from "@/lib/db/schema";
import type { RowObject } from "@/lib/db/store";
import { assertPermission } from "@/lib/rbac/authorization";
import { nowIso } from "@/lib/utils";
import type { ActorContext } from "@/types/domain";

export interface FullBackupArchive {
  schemaVersion: string;
  createdAt: string;
  createdBy: string;
  provider: string;
  sheetCount: number;
  checksumSha256: string;
  tables: Record<SheetName, RowObject[]>;
}

/**
 * Full 29-table Backup & Integrity Verification Service (Super Admin only).
 */
export class BackupService {
  async createFullBackup(actor: ActorContext | null): Promise<FullBackupArchive> {
    const active = assertPermission(actor, "backup", "MANAGE");
    const store = getTableStore();
    const tables = await store.getMany([...SHEET_NAMES]);

    const checksumSha256 = crypto
      .createHash("sha256")
      .update(JSON.stringify(tables))
      .digest("hex");

    const archive: FullBackupArchive = {
      schemaVersion: "1.0",
      createdAt: nowIso(),
      createdBy: active.user.email,
      provider: store.provider,
      sheetCount: SHEET_NAMES.length,
      checksumSha256,
      tables,
    };

    await logAudit({
      userId: active.user.id,
      userEmail: active.user.email,
      action: "BACKUP_CREATE",
      entityType: "SystemBackup",
      entityId: checksumSha256.slice(0, 16),
      metadata: { sheetCount: SHEET_NAMES.length },
    });

    return archive;
  }

  verifyArchiveIntegrity(archive: FullBackupArchive): {
    valid: boolean;
    reason?: string;
  } {
    if (!archive.tables || typeof archive.tables !== "object") {
      return { valid: false, reason: "Thiếu dữ liệu các bảng." };
    }
    for (const sheet of SHEET_NAMES) {
      if (!Array.isArray(archive.tables[sheet])) {
        return { valid: false, reason: `Thiếu bảng bắt buộc '${sheet}'.` };
      }
    }
    const computed = crypto
      .createHash("sha256")
      .update(JSON.stringify(archive.tables))
      .digest("hex");
    if (computed !== archive.checksumSha256) {
      return {
        valid: false,
        reason: "Mã kiểm tra toàn vẹn SHA-256 không khớp (tệp có thể bị chỉnh sửa).",
      };
    }
    return { valid: true };
  }
}

