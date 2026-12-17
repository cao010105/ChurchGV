import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { assertPermission } from "@/lib/rbac/authorization";
import { EmailNotificationService } from "@/modules/notifications/application/email-notification-service";

const testEmailSchema = z.object({
  to: z.string().email("Địa chỉ email nhận thử không hợp lệ.").optional(),
});

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const active = assertPermission(actor, "settings", "MANAGE");
    const raw = await req.json().catch(() => ({}));
    const body = testEmailSchema.parse(raw);

    const targetEmail = body.to || active.user.email;
    const result = await EmailNotificationService.sendConnectionTest(targetEmail);
    if (!result.ok) {
      return NextResponse.json(
        { ok: false, provider: result.provider, error: result.error },
        { status: 502 }
      );
    }
    return NextResponse.json({
      ok: true,
      provider: result.provider,
      sentTo: targetEmail,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

