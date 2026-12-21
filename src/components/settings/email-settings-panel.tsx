"use client";

import React, { useState } from "react";
import type {
  ApprovalNotificationRecord,
  EmailRuntimeConfig,
} from "@/modules/notifications/domain/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useGlobalNotification } from "@/components/notifications/global-notification-provider";
import {
  DEFAULT_PAGE_SIZE,
  Pagination,
  paginateItems,
} from "@/components/ui/pagination";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Mail, RefreshCw, Send } from "lucide-react";

interface EmailSettingsPanelProps {
  initialConfig: EmailRuntimeConfig;
  initialLogs: ApprovalNotificationRecord[];
  initialStats: {
    total: number;
    sent: number;
    failed: number;
    pending: number;
  };
}

const NOTIF_TYPE_VI: Record<string, string> = {
  APPROVAL_PENDING_SENIOR_LEADER: "Câu hỏi mới chờ Huynh trưởng duyệt",
  APPROVAL_ESCALATED_TO_PRIEST: "Chuyển cấp lên Cha phê duyệt",
  APPROVAL_STEP2_PRIEST: "Chuyển Cha duyệt Bước 2",
  TEACHER_APPROVAL_RESULT: "Kết quả phê duyệt gửi Giáo lý viên",
  ADMIN_NO_RECIPIENT_WARNING: "Cảnh báo chưa có người phê duyệt",
  EMAIL_CONNECTION_TEST: "Kiểm tra kết nối Email",
};

function statusBadge(status: string): {
  label: string;
  variant: "success" | "danger" | "warning" | "muted";
} {
  switch (status) {
    case "SENT":
      return { label: "Thành công", variant: "success" };
    case "FAILED":
      return { label: "Thất bại", variant: "danger" };
    case "SENDING":
    case "RETRYING":
      return { label: "Đang gửi", variant: "warning" };
    default:
      return { label: "Chờ gửi", variant: "muted" };
  }
}

export function EmailSettingsPanel({
  initialConfig,
  initialLogs,
  initialStats,
}: EmailSettingsPanelProps) {
  const [config, setConfig] = useState(initialConfig);
  const [enabled, setEnabled] = useState(initialConfig.enabled);
  const [provider, setProvider] = useState(initialConfig.provider || "resend");
  const [from, setFrom] = useState(initialConfig.from);
  const [testTo, setTestTo] = useState("");
  const [logs, setLogs] = useState(initialLogs);
  const [stats, setStats] = useState(initialStats);
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const { notifySuccess, notifyError } = useGlobalNotification();

  const pagedLogs = paginateItems(logs, page, DEFAULT_PAGE_SIZE);

  async function refreshLogs() {
    const res = await fetch("/api/admin/email/logs");
    if (res.ok) {
      const data = await res.json();
      setConfig(data.config);
      setLogs(data.logs ?? []);
      setStats(data.stats);
    }
  }

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/email/logs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ enabled, provider, from }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.details?.[0]?.message ?? data.error ?? "Lưu thất bại.";
        setError(msg);
        notifyError({ title: "Lưu cấu hình Email thất bại", message: msg });
      } else {
        setConfig(data.config);
        setSuccess("Đã lưu cấu hình thông báo Email.");
        notifySuccess({
          title: "Lưu cấu hình Email thành công!",
          message: "Cài đặt dịch vụ gửi Email đã được áp dụng cho toàn hệ thống.",
          details: [
            { label: "Trạng thái", value: enabled ? "Đang bật" : "Đang tắt" },
            { label: "Nhà cung cấp", value: provider.toUpperCase() },
            { label: "Email người gửi", value: from },
          ],
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleTestEmail() {
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/email/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(testTo.trim() ? { to: testTo.trim() } : {}),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error ?? "Kiểm tra kết nối Email thất bại.";
        setError(msg);
        notifyError({
          title: "Kiểm tra kết nối Email thất bại",
          message: msg,
          nextStepText:
            "Vui lòng kiểm tra biến môi trường EMAIL_API_KEY và EMAIL_FROM trên máy chủ.",
        });
      } else {
        const msg = `Đã gửi email kiểm tra thành công tới ${data.sentTo}!`;
        setSuccess(msg);
        notifySuccess({
          title: "Kết nối Email hoạt động tốt!",
          message: msg,
          details: [
            { label: "Nhà cung cấp", value: String(data.provider ?? provider).toUpperCase() },
            { label: "Địa chỉ nhận thử", value: data.sentTo },
          ],
          statusText: "Email Provider đã xác nhận gửi thành công.",
        });
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRetry(notificationId: string) {
    setError(null);
    setSuccess(null);
    setRetryingId(notificationId);
    try {
      const res = await fetch(`/api/admin/email/retry/${notificationId}`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error ?? "Không thể gửi lại email.";
        setError(msg);
        notifyError({ title: "Gửi lại Email thất bại", message: msg });
      } else if (data.record?.status === "SENT") {
        setSuccess("Đã gửi lại email thành công!");
        notifySuccess({
          title: "Gửi lại Email thành công!",
          message: `Email tới ${data.record.recipient_email} đã được gửi thành công.`,
          statusText: "Không tạo thêm yêu cầu phê duyệt trùng lặp.",
        });
      } else {
        const msg =
          data.record?.last_error ??
          "Gửi lại email vẫn thất bại. Vui lòng kiểm tra cấu hình.";
        setError(msg);
        notifyError({ title: "Gửi lại Email chưa thành công", message: msg });
      }
      await refreshLogs();
    } finally {
      setRetryingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-blue-700" />
                Cấu hình Thông báo Email Phê duyệt
              </CardTitle>
              <CardDescription>
                Quản lý gửi email tự động cho Huynh trưởng cấp cao và Cha phê
                duyệt. Khóa API luôn được bảo vệ trong biến môi trường máy chủ.
              </CardDescription>
            </div>
            <Badge variant={config.apiKeyConfigured ? "success" : "warning"}>
              {config.apiKeyConfigured
                ? "Đã cấu hình khóa Email API"
                : "Chưa cấu hình EMAIL_API_KEY"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
              {error}
            </div>
          )}
          {success && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              {success}
            </div>
          )}

          <form
            onSubmit={handleSaveConfig}
            className="grid gap-3 md:grid-cols-3"
          >
            <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-4 w-4"
              />
              <span>Bật gửi Email thông báo phê duyệt</span>
            </label>

            <select
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
            >
              <option value="gmail">Gmail SMTP (Miễn phí, không cần tên miền)</option>
              <option value="resend">Resend (Cần tên miền riêng)</option>
            </select>

            <Input
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              placeholder="CHURCH GV <no-reply@church-gv.org>"
              required
            />

            <div className="flex flex-wrap items-center gap-2 md:col-span-3">
              <Button type="submit" disabled={busy}>
                Lưu cấu hình Email
              </Button>
              <Input
                type="email"
                value={testTo}
                onChange={(e) => setTestTo(e.target.value)}
                placeholder="Email nhận thử (để trống = gửi về email của bạn)"
                className="max-w-xs"
              />
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={handleTestEmail}
              >
                <Send className="h-4 w-4" />
                Kiểm tra kết nối
              </Button>
            </div>
          </form>

          {/* Stats */}
          <div className="grid gap-3 pt-2 sm:grid-cols-4">
            <div className="rounded-lg bg-slate-50 p-3">
              <div className="text-xs text-slate-500">Tổng lượt gửi</div>
              <div className="text-xl font-bold text-slate-900">
                {stats.total}
              </div>
            </div>
            <div className="rounded-lg bg-emerald-50 p-3">
              <div className="text-xs text-emerald-700">Thành công</div>
              <div className="text-xl font-bold text-emerald-800">
                {stats.sent}
              </div>
            </div>
            <div className="rounded-lg bg-rose-50 p-3">
              <div className="text-xs text-rose-700">Thất bại</div>
              <div className="text-xl font-bold text-rose-800">
                {stats.failed}
              </div>
            </div>
            <div className="rounded-lg bg-amber-50 p-3">
              <div className="text-xs text-amber-700">Đang xử lý</div>
              <div className="text-xl font-bold text-amber-800">
                {stats.pending}
              </div>
            </div>
          </div>

          {/* Logs */}
          <div className="pt-2">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Lịch sử gửi Email ({logs.length})
              </h3>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={refreshLogs}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Làm mới
              </Button>
            </div>

            {logs.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                Chưa có bản ghi gửi email nào.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 text-xs">
                {pagedLogs.items.map((log) => {
                  const st = statusBadge(log.status);
                  return (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-900">
                            {log.recipient_email || "Không có người nhận"}
                          </span>
                          <Badge variant={st.variant}>{st.label}</Badge>
                          <span className="text-slate-500">
                            {NOTIF_TYPE_VI[log.notification_type] ??
                              "Thông báo phê duyệt"}
                          </span>
                        </div>
                        <div className="mt-0.5 text-slate-500">
                          Số lần thử: {log.attempt_count} •{" "}
                          {new Date(log.created_at).toLocaleString("vi-VN")}
                          {log.last_error && (
                            <span className="ml-2 text-rose-700">
                              - {log.last_error}
                            </span>
                          )}
                        </div>
                      </div>
                      {log.status === "FAILED" && log.recipient_email && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={retryingId === log.id}
                          onClick={() => handleRetry(log.id)}
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          {retryingId === log.id ? "Đang gửi..." : "Gửi lại"}
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
            <Pagination
              page={pagedLogs.page}
              pageSize={DEFAULT_PAGE_SIZE}
              total={pagedLogs.total}
              onPageChange={setPage}
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

