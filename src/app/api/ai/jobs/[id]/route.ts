import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { assertPermission } from "@/lib/rbac/authorization";
import { NotFoundError, AuthorizationError } from "@/shared/domain/errors";
import { AiPermissionGuard } from "@/modules/ai-core/domain/guards";
import {
  aiJobsRepo,
  aiResultsRepo,
} from "@/modules/ai-core/infrastructure/ai-repositories";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    AiPermissionGuard.assertAiCenterEnabled();
    const active = assertPermission(actor, "ai", "VIEW");
    const { id } = await context.params;

    const job = await aiJobsRepo.findById(id);
    if (!job) {
      throw new NotFoundError("Không tìm thấy tác vụ AI.");
    }

    const isAdmin =
      active.roles.includes("SUPER_ADMIN") ||
      active.roles.includes("EDUCATION_ADMIN");
    if (!isAdmin && job.user_id !== active.user.id) {
      throw new AuthorizationError(
        "Bạn chỉ có thể xem tác vụ AI do chính mình tạo.",
        403
      );
    }

    const result = await aiResultsRepo.findByJobId(job.id);
    return NextResponse.json({ job, result });
  } catch (err) {
    return handleApiError(err);
  }
}

