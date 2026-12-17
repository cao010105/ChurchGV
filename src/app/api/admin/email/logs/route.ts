import { NextResponse } from "next/server";
import { z } from "zod";
import { logAudit } from "@/lib/audit/logger";
import { getCurrentActor } from "@/lib/auth/session";
import { settingsRepo } from "@/lib/db/repositories";
import { handleApiError } from "@/lib/http";
import { assertPermission } from "@/lib/rbac/authorization";
import { EmailNotificationService } from "@/modules/notifications/application/email-notification-service";

const updateEmailConfigSchema = z.object({
  enabled: z.boolean().optional(),
  provider: z.enum(["resend", "gmail"]).optional(),
  from: z
    .string()
    .trim()
    .min(5, "Địa chỉ Email người gửi không hợp lệ.")
    .max(160)
    .optional(),
});

export async function GET() {
  try {
    const actor = await getCurrentActor();
    assertPermission(actor, "settings", "MANAGE");
    const [config, data] = await Promise.all([
      EmailNotificationService.getRuntimeConfig(),
      EmailNotificationService.getLogsAndStats(100),
    ]);
    return NextResponse.json({ config, ...data });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await getCurrentActor();
    const active = assertPermission(actor, "settings", "MANAGE");
    const body = updateEmailConfigSchema.parse(await req.json());

    if (body.enabled !== undefined) {
      await settingsRepo.upsert(
        "email_notifications_enabled",
        body.enabled,
        active.user.id
      );
    }
    if (body.provider !== undefined) {
      await settingsRepo.upsert("email_provider", body.provider, active.user.id);
    }
    if (body.from !== undefined) {
      await settingsRepo.upsert("email_from", body.from, active.user.id);
    }

    await logAudit({
      userId: active.user.id,
      userEmail: active.user.email,
      action: "EMAIL_CONFIG_UPDATE",
      entityType: "SystemSettings",
      entityId: "email_config",
      changes: body,
    });

    const config = await EmailNotificationService.getRuntimeConfig();
    return NextResponse.json({ config });
  } catch (err) {
    return handleApiError(err);
  }
}
