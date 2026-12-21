"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { ApprovalQueueItem } from "@/lib/services/approval-service";
import type { ClassRecord } from "@/types/domain";
import { DIFFICULTY_LABELS, QUESTION_TYPE_LABELS } from "@/lib/question-labels";
import { formatContentGroupLabel } from "@/lib/ui/labels";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DepartmentClassSelector } from "@/components/shared/department-class-selector";
import { useGlobalNotification } from "@/components/notifications/global-notification-provider";
import { buildEscalationNotification } from "@/components/notifications/notification-queue";
import { GuidePanel } from "@/components/shared/guide-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ArrowUpRight,
  CheckCircle2,
  Mail,
  RotateCw,
  ShieldAlert,
  X,
  XCircle,
} from "lucide-react";

const SUGGESTED_ESCALATION_REASONS = [
  "Câu hỏi khó, cần thẩm định chuyên môn.",
  "Nội dung liên quan đến giáo lý, thần học hoặc Kinh Thánh.",
  "Cần Cha xem xét để bảo đảm tính chính xác.",
  "Huynh trưởng bận, chưa thể xử lý.",
  "Lý do khác",
];

function formatEmailStatusVi(status: string): {
  label: string;
  variant: "success" | "warning" | "danger" | "muted";
} {
  switch (status) {
    case "SENT":
      return { label: "Đã gửi email", variant: "success" };
    case "FAILED":
      return { label: "Gửi email thất bại", variant: "danger" };
    case "SENDING":
    case "RETRYING":
      return { label: "Đang gửi email", variant: "warning" };
    default:
      return { label: "Chờ gửi email", variant: "muted" };
  }
}

interface ApprovalCenterProps {
  initialStats: {
    pending: number;
    pendingPriestStep2: number;
    approved: number;
    rejected: number;
    revisionRequired: number;
  };
  initialQueue: ApprovalQueueItem[];
  classes?: ClassRecord[];
  initialSelectedId?: string;
  canAccessPriestView?: boolean;
}

export function ApprovalCenter({
  initialStats,
  initialQueue,
  classes = [],
  initialSelectedId,
  canAccessPriestView = false,
}: ApprovalCenterProps) {
  const [stats, setStats] = useState(initialStats);
  const [queue, setQueue] = useState<ApprovalQueueItem[]>(initialQueue);
  const [selectedId, setSelectedId] = useState<string>(
    (initialSelectedId &&
    initialQueue.some((i) => i.submission.id === initialSelectedId)
      ? initialSelectedId
      : initialQueue[0]?.submission.id) ?? ""
  );
  const [stepFilter, setStepFilter] = useState<"ALL" | "STEP1" | "STEP2">("ALL");
  const [filterDeptId, setFilterDeptId] = useState("");
  const [filterClassId, setFilterClassId] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Escalate to Priest modal state
  const [escalateOpen, setEscalateOpen] = useState(false);
  const [escalateReason, setEscalateReason] = useState("");
  const [escalating, setEscalating] = useState(false);
  const { notify, notifySuccess, notifyError } = useGlobalNotification();

  const classById = new Map(classes.map((c) => [c.id, c]));

  const filteredQueue = queue.filter((item) => {
    if (stepFilter === "STEP1" && item.submission.current_step !== 1) return false;
    if (stepFilter === "STEP2" && item.submission.current_step !== 2) return false;
    if (filterClassId && item.question.class_id !== filterClassId) return false;
    if (filterDeptId && !filterClassId) {
      const cls = classById.get(item.question.class_id);
      const belongs =
        item.question.class_id === filterDeptId ||
        cls?.parent_id === filterDeptId;
      if (!belongs) return false;
    }
    return true;
  });

  const selected =
    filteredQueue.find((q) => q.submission.id === selectedId) ??
    filteredQueue[0] ??
    null;

  async function refresh() {
    const res = await fetch("/api/approvals");
    if (res.ok) {
      const data = await res.json();
      setStats(data.stats);
      setQueue(data.queue);
      setSelectedId(data.queue[0]?.submission.id ?? "");
    }
  }

  async function handleReview(
    action: "APPROVE" | "REJECT" | "REQUEST_REVISION"
  ) {
    if (!selected) return;
    setError(null);
    setSuccess(null);
    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/approvals/${selected.submission.id}/review`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, reason }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        const msg =
          data.details?.[0]?.message ?? data.error ?? "Xử lý thất bại.";
        setError(msg);
        notifyError({ title: "Không thể xử lý phê duyệt", message: msg });
      } else {
        setReason("");
        if (action === "APPROVE") {
          const msg = data.finalApproved
            ? `Đã phê duyệt câu hỏi ${selected.question.code} vào Ngân hàng chính thức.`
            : `Đã duyệt Bước 1 cho câu hỏi ${selected.question.code}. Đang chuyển Cha phê duyệt Bước 2.`;
          setSuccess(msg);
          notifySuccess({
            title: data.finalApproved
              ? "Phê duyệt chính thức thành công!"
              : "Đã phê duyệt Bước 1!",
            message: msg,
            details: [
              { label: "Mã câu hỏi", value: selected.question.code },
              { label: "Lớp / Môn", value: `${selected.class_name} • ${selected.subject_name}` },
              { label: "Người gửi", value: selected.submitter_name },
            ],
            statusText: data.finalApproved
              ? "Câu hỏi đã vào Ngân hàng chính thức và có thể dùng để tạo đề thi."
              : "Câu hỏi đã chuyển lên bước phê duyệt bổ sung của Cha.",
          });
        } else if (action === "REQUEST_REVISION") {
          const msg = `Đã yêu cầu chỉnh sửa cho câu hỏi ${selected.question.code}.`;
          setSuccess(msg);
          notifySuccess({
            title: "Đã gửi yêu cầu chỉnh sửa!",
            message: msg,
            details: [
              { label: "Mã câu hỏi", value: selected.question.code },
              { label: "Nội dung góp ý", value: reason.trim() },
            ],
            statusText: "Giáo lý viên đã được thông báo để chỉnh sửa và gửi lại.",
          });
        } else {
          const msg = `Đã từ chối câu hỏi ${selected.question.code}.`;
          setSuccess(msg);
          notifySuccess({
            title: "Đã từ chối câu hỏi",
            message: msg,
            details: [
              { label: "Mã câu hỏi", value: selected.question.code },
              { label: "Lý do từ chối", value: reason.trim() },
            ],
            statusText: "Kết quả từ chối đã được lưu vào lịch sử phê duyệt.",
          });
        }
        await refresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEscalateToPriest(e: React.FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setError(null);
    setSuccess(null);
    if (escalateReason.trim().length < 5) {
      setError("Vui lòng nhập lý do chuyển lên Cha (tối thiểu 5 ký tự).");
      return;
    }
    setEscalating(true);
    try {
      const res = await fetch(
        `/api/approvals/${selected.submission.id}/escalate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reason: escalateReason.trim() }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        const msg =
          data.details?.[0]?.message ??
          data.error ??
          "Không thể chuyển yêu cầu lên Cha.";
        setError(msg);
        notifyError({ title: "Chuyển cấp thất bại", message: msg });
      } else {
        const savedReason = escalateReason.trim();
        setEscalateOpen(false);
        setEscalateReason("");
        setSuccess(
          `Đã chuyển câu hỏi ${selected.question.code} lên Cha - Phê duyệt cấp cao.`
        );
        notify(
          buildEscalationNotification({
            questionCode: selected.question.code,
            reason: savedReason,
            notifications: data.notifications,
          })
        );
        await refresh();
      }
    } finally {
      setEscalating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Trung tâm Phê duyệt Câu hỏi
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Mọi câu hỏi đều phải qua kiểm duyệt trước khi sử dụng trong đề thi
            chính thức. Câu hỏi Giáo lý / Kinh Thánh / Thần học có bước duyệt bổ
            sung từ Cha.
          </p>
        </div>
        {canAccessPriestView && (
          <Link href="/approvals/escalated">
            <Button variant="outline" size="sm">
              <ArrowUpRight className="h-4 w-4" />
              Trang Phê duyệt Cấp cao (Cha)
            </Button>
          </Link>
        )}
      </div>

      <GuidePanel {...PAGE_GUIDES.approvals} />

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <div className="text-xs font-medium uppercase text-slate-500">
              Chờ phê duyệt
            </div>
            <div className="mt-1 text-2xl font-bold text-amber-700">
              {stats.pending}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              Trong đó chờ Cha Bước 2: {stats.pendingPriestStep2}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="text-xs font-medium uppercase text-slate-500">
              Đã duyệt chính thức
            </div>
            <div className="mt-1 text-2xl font-bold text-emerald-700">
              {stats.approved}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="text-xs font-medium uppercase text-slate-500">
              Cần chỉnh sửa
            </div>
            <div className="mt-1 text-2xl font-bold text-orange-700">
              {stats.revisionRequired}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="text-xs font-medium uppercase text-slate-500">
              Bị từ chối
            </div>
            <div className="mt-1 text-2xl font-bold text-rose-700">
              {stats.rejected}
            </div>
          </CardContent>
        </Card>
      </div>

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

      {/* Queue + Review Detail Split */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle>Hàng chờ duyệt ({filteredQueue.length})</CardTitle>
              <select
                value={stepFilter}
                onChange={(e) =>
                  setStepFilter(e.target.value as "ALL" | "STEP1" | "STEP2")
                }
                className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs"
              >
                <option value="ALL">Tất cả bước</option>
                <option value="STEP1">Bước 1</option>
                <option value="STEP2">Chờ Cha (Bước 2)</option>
              </select>
            </div>
            {classes.length > 0 && (
              <div className="pt-2">
                <DepartmentClassSelector
                  departmentId={filterDeptId}
                  classId={filterClassId}
                  onDepartmentChange={(d) => {
                    setFilterDeptId(d);
                    setFilterClassId("");
                  }}
                  onClassChange={setFilterClassId}
                  allClasses={classes}
                  mode="filter"
                  showLabels={false}
                />
              </div>
            )}
          </CardHeader>
          <CardContent className="p-2">
            {filteredQueue.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                Hiện không có câu hỏi nào đang chờ duyệt.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredQueue.map((item) => {
                  const isSelected =
                    selected?.submission.id === item.submission.id;
                  return (
                    <button
                      key={item.submission.id}
                      type="button"
                      onClick={() => setSelectedId(item.submission.id)}
                      className={`w-full rounded-lg p-3 text-left transition-colors cursor-pointer ${
                        isSelected ? "bg-[#1e3a5f]/5 ring-1 ring-[#1e3a5f]/30" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1e3a5f]">
                          {item.question.code}
                        </span>
                        <Badge
                          variant={
                            item.submission.current_step === 2
                              ? "navy"
                              : "warning"
                          }
                        >
                          Bước {item.submission.current_step}/
                          {item.submission.required_steps}
                        </Badge>
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm font-medium text-slate-900">
                        {item.version.stem_html}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>{item.class_name}</span>
                        <span>•</span>
                        <span>{item.subject_name}</span>
                        <span>•</span>
                        <span>{item.submitter_name}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          {!selected ? (
            <CardContent className="py-16 text-center text-sm text-slate-500">
              Chọn một câu hỏi từ hàng chờ bên trái để xem chi tiết và phê duyệt.
            </CardContent>
          ) : (
            <>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>
                      {selected.question.code} (Phiên bản{" "}
                      {selected.version.version_number})
                    </CardTitle>
                    <CardDescription>
                      {selected.class_name} • {selected.subject_name} • Người
                      gửi: {selected.submitter_name}
                    </CardDescription>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="navy">
                      {QUESTION_TYPE_LABELS[selected.question.question_type]}
                    </Badge>
                    <Badge>
                      {DIFFICULTY_LABELS[selected.question.difficulty_level]}
                    </Badge>
                    <Badge variant="warning">
                      {formatContentGroupLabel(selected.question.content_group)}
                    </Badge>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {selected.policy && (
                  <div className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">
                    <strong>Chính sách áp dụng:</strong> {selected.policy.name}{" "}
                    (Bước {selected.submission.current_step}/
                    {selected.submission.required_steps})
                  </div>
                )}

                {selected.version.passage_text && (
                  <blockquote className="rounded-lg border-l-4 border-[#1e3a5f] bg-slate-50 p-3 text-sm italic text-slate-700">
                    {selected.version.passage_text}
                    {selected.version.scripture_citation && (
                      <div className="mt-1 text-right text-xs font-semibold not-italic">
                        - {selected.version.scripture_citation}
                      </div>
                    )}
                  </blockquote>
                )}

                <div className="text-base font-medium text-slate-900">
                  {selected.version.stem_html}
                </div>

                {selected.options.length > 0 && (
                  <ul className="space-y-1.5 text-sm">
                    {selected.options.map((o) => (
                      <li
                        key={o.id}
                        className={`rounded-lg border px-3 py-2 ${
                          o.is_correct
                            ? "border-emerald-300 bg-emerald-50 font-medium text-emerald-900"
                            : "border-slate-200"
                        }`}
                      >
                        <strong>{o.option_key}.</strong> {o.content_html}
                        {o.match_target_text && ` ↔ ${o.match_target_text}`}
                      </li>
                    ))}
                  </ul>
                )}

                {selected.version.explanation_html && (
                  <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                    <strong>Giải thích:</strong>{" "}
                    {selected.version.explanation_html}
                  </div>
                )}

                {selected.version.source_reference && (
                  <div className="text-xs text-slate-600">
                    <strong>Nguồn tham khảo:</strong>{" "}
                    {selected.version.source_reference}
                  </div>
                )}

                {/* Trạng thái gửi Email thông báo */}
                {selected.notifications.length > 0 && (
                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 text-xs space-y-1.5">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-700">
                      <Mail className="h-3.5 w-3.5" />
                      Trạng thái thông báo Email ({selected.notifications.length})
                    </div>
                    {selected.notifications.slice(0, 4).map((n) => {
                      const st = formatEmailStatusVi(n.status);
                      return (
                        <div
                          key={n.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-slate-600"
                        >
                          <span className="truncate">
                            {n.recipient_email || "Cảnh báo chưa có người nhận"}
                          </span>
                          <Badge variant={st.variant}>{st.label}</Badge>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Lịch sử chuyển cấp lên Cha */}
                {selected.escalations.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs space-y-1.5">
                    <div className="font-semibold text-amber-900">
                      Lịch sử chuyển cấp lên Cha ({selected.escalations.length})
                    </div>
                    {selected.escalations.map((esc) => (
                      <div key={esc.id} className="text-amber-900">
                        <div>
                          <strong>{esc.from_approver_name}</strong> chuyển lên Cha •{" "}
                          <span>
                            {new Date(esc.created_at).toLocaleString("vi-VN")}
                          </span>
                        </div>
                        <div className="mt-0.5 text-amber-800">
                          Lý do: {esc.reason}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {!selected.can_actor_review ? (
                  <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{selected.cannot_review_reason}</span>
                  </div>
                ) : (
                  <div className="space-y-3 border-t border-slate-100 pt-4">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Nhận xét / Lý do (bắt buộc khi Từ chối hoặc Yêu cầu chỉnh sửa)
                      </label>
                      <textarea
                        rows={2}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Nhập nhận xét chuyên môn hoặc lý do..."
                        className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
                      />
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        disabled={submitting}
                        onClick={() => handleReview("APPROVE")}
                        className="bg-emerald-700 hover:bg-emerald-800"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {selected.submission.current_step === 1 &&
                        selected.submission.required_steps === 2
                          ? "Phê duyệt Bước 1"
                          : "Phê duyệt chính thức"}
                      </Button>
                      <Button
                        variant="outline"
                        disabled={submitting}
                        onClick={() => handleReview("REQUEST_REVISION")}
                      >
                        <RotateCw className="h-4 w-4" />
                        Yêu cầu chỉnh sửa
                      </Button>
                      <Button
                        variant="destructive"
                        disabled={submitting}
                        onClick={() => handleReview("REJECT")}
                      >
                        <XCircle className="h-4 w-4" />
                        Từ chối
                      </Button>
                      {selected.can_actor_escalate && (
                        <Button
                          type="button"
                          variant="outline"
                          disabled={submitting}
                          className="border-amber-400 text-amber-800 hover:bg-amber-50"
                          onClick={() => {
                            setEscalateReason("");
                            setEscalateOpen(true);
                          }}
                        >
                          <ArrowUpRight className="h-4 w-4" />
                          Chuyển lên Cha - Phê duyệt cấp cao
                        </Button>
                      )}
                    </div>
                  </div>
                )}
              </CardContent>
            </>
          )}
        </Card>
      </div>

      {/* Modal Chuyển lên Cha */}
      {escalateOpen && selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Chuyển lên Cha - Phê duyệt cấp cao
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Câu hỏi {selected.question.code} • Chuyển cấp không phải là phê
                  duyệt; Cha sẽ nhận email và thẩm định trực tiếp.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEscalateOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleEscalateToPriest} className="mt-4 space-y-4">
              <div>
                <div className="mb-1.5 text-xs font-medium text-slate-700">
                  Chọn nhanh lý do gợi ý:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SUGGESTED_ESCALATION_REASONS.map((item) => (
                    <button
                      key={item}
                      type="button"
                      onClick={() =>
                        setEscalateReason(
                          item === "Lý do khác" ? "" : item
                        )
                      }
                      className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 hover:border-amber-400 hover:bg-amber-50 cursor-pointer"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Lý do chuyển lên Cha *
                </label>
                <textarea
                  rows={3}
                  value={escalateReason}
                  onChange={(e) => setEscalateReason(e.target.value)}
                  placeholder="Nhập rõ lý do cần Cha xem xét thẩm định..."
                  required
                  className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEscalateOpen(false)}
                >
                  Hủy
                </Button>
                <Button
                  type="submit"
                  disabled={escalating}
                  className="bg-amber-600 hover:bg-amber-700"
                >
                  {escalating ? "Đang chuyển..." : "Xác nhận chuyển lên Cha"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

