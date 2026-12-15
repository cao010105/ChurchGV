import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { BackupService } from "@/modules/backup/application/backup-service";

const backupService = new BackupService();

export async function GET() {
  try {
    const actor = await getCurrentActor();
    const archive = await backupService.createFullBackup(actor);
    const stamp = archive.createdAt.slice(0, 10);
    return new NextResponse(JSON.stringify(archive, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="church-exam-backup-${stamp}.json"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

