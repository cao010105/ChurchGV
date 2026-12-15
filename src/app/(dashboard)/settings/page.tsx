import { getCurrentActor } from "@/lib/auth/session";
import { assertPermission, hasPermission } from "@/lib/rbac/authorization";
import { settingsRepo } from "@/lib/db/repositories";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import {
  formatSettingCategory,
  formatSettingKey,
  formatSettingValue,
} from "@/lib/ui/labels";

export default async function SettingsPage() {
  const actor = await getCurrentActor();
  assertPermission(actor, "settings", "VIEW");
  const settings = await settingsRepo.list();
  const canBackup = Boolean(actor && hasPermission(actor, "backup", "MANAGE"));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Cài đặt Hệ thống &amp; Sao lưu Dữ liệu
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Cấu hình tên hiển thị nhà thờ, vai trò mặc định, cấp độ câu hỏi và
          sao lưu toàn bộ 29 bảng cơ sở dữ liệu.
        </p>
      </div>

      {canBackup && (
        <Card>
          <CardHeader>
            <CardTitle>Sao lưu Toàn bộ Dữ liệu Hệ thống</CardTitle>
            <CardDescription>
              Xuất toàn bộ dữ liệu (tài khoản, phân quyền, ngành/lớp, câu hỏi,
              phê duyệt, đề thi, nhật ký...) kèm mã kiểm tra toàn vẹn.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <a href="/api/admin/backup">
              <Button>
                <Download className="h-4 w-4" />
                Tải bản sao lưu dữ liệu
              </Button>
            </a>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Tham số hệ thống ({settings.length})</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-slate-100">
            {settings.map((s) => (
              <div
                key={s.id}
                className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900">
                      {formatSettingKey(s.key)}
                    </span>
                    <Badge variant="muted">
                      {formatSettingCategory(s.category)}
                    </Badge>
                  </div>
                  {s.description && (
                    <p className="mt-0.5 text-xs text-slate-500">
                      {s.description}
                    </p>
                  )}
                </div>
                <span className="rounded bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-800">
                  {formatSettingValue(s.value_json)}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

