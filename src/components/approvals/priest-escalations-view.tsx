"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import type { EscalatedApprovalItem } from "@/modules/notifications/application/escalation-service";
import type { ClassRecord, TopicRecord } from "@/types/domain";
import { DIFFICULTY_LABELS, QUESTION_TYPE_LABELS } from "@/lib/question-labels";
import { formatContentGroupLabel } from "@/lib/ui/labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { DepartmentClassSelector } from "@/components/shared/department-class-selector";
import { useGlobalNotification } from "@/components/notifications/global-notification-provider";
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
  ArrowLeft,
  CheckCircle2,
  RotateCw,
  ShieldAlert,
  XCircle,
} from "lucide-react";

interface PriestEscalationsViewProps {
  initialItems: EscalatedApprovalItem[];
  classes: ClassRecord[];
  topics: TopicRecord[];
  initialSelectedId?: string;
}

export function PriestEscalationsView({
  initialItems,
  classes,
  topics,
  initialSelectedId,
}: PriestEscalationsViewProps) {
  const [items, setItems] = useState<EscalatedApprovalItem[]>(initialItems);
  const [statusFilter, setStatusFilter] = useState<"OPEN" | "RESOLVED" | "ALL">(
    "OPEN"
  );
  const [filterDeptId, setFilterDeptId] = useState("");
  const [filterClassId, setFilterClassId] = useState("");
  const [filterTopicId, setFilterTopicId] = useState("");
  const [filterEscalator, setFilterEscalator] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedSubId, setSelectedSubId] = useState<string>(
    initialSelectedId || initialItems[0]?.submission.id || ""
  );
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const { notifySuccess, notifyError } = useGlobalNotification();

  const escalators = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of items) {
      map.set(item.escalation.from_approver_id, item.escalator_name);
    }
    return Array.from(map.entries());
  }, [items]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (statusFilter !== "ALL" && item.escalation.status !== statusFilter) {
        return false;
      }
      if (filterDeptId && item.department_id !== filterDeptId) return false;
      if (filterClassId && item.question.class_id !== filterClassId) return false;
      if (filterTopicId && item.question.topic_id !== filterTopicId) return false;
      if (
        filterEscalator &&
        item.escalation.from_approver_id !== filterEscalator
      ) {
        return false;
      }
      if (dateFrom && item.escalation.created_at.slice(0, 10) < dateFrom) {
        return false;
      }
      if (dateTo && item.escalation.created_at.slice(0, 10) > dateTo) {
        return false;
      }
      return true;
    });
  }, [
    items,
    statusFilter,
    filterDeptId,
    filterClassId,
    filterTopicId,
    filterEscalator,
    dateFrom,
    dateTo,
  ]);

  const selected =
    filtered.find((x) => x.submission.id === selectedSubId) ??
    filtered[0] ??
    null;

  async function refresh() {
    const res = await fetch("/api/approvals/escalated?status=ALL");
    if (res.ok) {
      const data = await res.json();
      setItems(data.items ?? []);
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
        notifyError({ title: "Không thể xử lý yêu cầu", message: msg });
      } else {
        const savedReason = reason.trim();
        setReason("");
        const msg =
          action === "APPROVE"
            ? `Cha đã phê duyệt chính thức câu hỏi ${selected.question.code} vào Ngân hàng câu hỏi.`
            : action === "REQUEST_REVISION"
              ? `Đã gửi yêu cầu chỉnh sửa câu hỏi ${selected.question.code}.`
              : `Đã từ chối câu hỏi ${selected.question.code}.`;
        setSuccess(msg);
        notifySuccess({
          title:
            action === "APPROVE"
              ? "Phê duyệt cấp cao thành công!"
              : action === "REQUEST_REVISION"
                ? "Đã yêu cầu chỉnh sửa!"
                : "Đã từ chối câu hỏi",
          message: msg,
          details: [
            { label: "Mã câu hỏi", value: selected.question.code },
            { label: "Phạm vi", value: `${selected.department_name} • ${selected.class_name}` },
            ...(savedReason ? [{ label: "Nhận xét của Cha", value: savedReason }] : []),
          ],
          statusText:
            "Kết quả đã được ghi nhận vào lịch sử phê duyệt và gửi thông báo về Giáo lý viên.",
        });
        await refresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Phê duyệt Cấp cao (Cha)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Danh sách các câu hỏi được Huynh trưởng cấp cao chuyển lên để Cha
            thẩm định và quyết định phê duyệt chính thức.
          </p>
        </div>
        <Link href="/approvals">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            Về Trung tâm Phê duyệt
          </Button>
        </Link>
      </div>

      <GuidePanel {...PAGE_GUIDES.approvalsEscalated} />

      {/* Filters */}
      <Card>
        <CardContent className="grid gap-3 pt-5 md:grid-cols-3 lg:grid-cols-6">
          <select
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "OPEN" | "RESOLVED" | "ALL")
            }
            className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
          >
            <option value="OPEN">Đang chờ Cha xử lý</option>
            <option value="RESOLVED">Đã xử lý</option>
            <option value="ALL">Tất cả trạng thái</option>
          </select>

          <select
            value={filterEscalator}
            onChange={(e) => setFilterEscalator(e.target.value)}
            className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
          >
            <option value="">Tất cả người chuyển</option>
            {escalators.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>

          <select
            value={filterTopicId}
            onChange={(e) => setFilterTopicId(e.target.value)}
            className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
          >
            <option value="">Tất cả chủ đề</option>
            {topics.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>

          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            title="Từ ngày"
          />
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            title="Đến ngày"
          />

          <div className="md:col-span-3 lg:col-span-6">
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
        </CardContent>
      </Card>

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

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Yêu cầu chuyển cấp ({filtered.length})</CardTitle>
          </CardHeader>
          <CardContent className="p-2">
            {filtered.length === 0 ? (
              <p className="py-10 text-center text-sm text-slate-500">
                Không có yêu cầu chuyển cấp nào phù hợp bộ lọc.
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {filtered.map((item) => {
                  const isSelected =
                    selected?.submission.id === item.submission.id;
                  return (
                    <button
                      key={item.escalation.id}
                      type="button"
                      onClick={() => setSelectedSubId(item.submission.id)}
                      className={`w-full rounded-lg p-3 text-left transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-[#1e3a5f]/5 ring-1 ring-[#1e3a5f]/30"
                          : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#1e3a5f]">
                          {item.question.code}
                        </span>
                        <Badge
                          variant={
                            item.escalation.status === "OPEN"
                              ? "warning"
                              : "success"
                          }
                        >
                          {item.escalation.status === "OPEN"
                            ? "Chờ Cha xem xét"
                            : "Đã xử lý"}
                        </Badge>
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm font-medium text-slate-900">
                        {item.version.stem_html}
                      </p>
                      <div className="mt-1 text-xs text-amber-800 line-clamp-1">
                        Lý do: {item.escalation.reason}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1.5 text-xs text-slate-500">
                        <span>{item.class_name}</span>
                        <span>•</span>
                        <span>Chuyển bởi: {item.escalator_name}</span>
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
              Chọn một yêu cầu chuyển cấp bên trái để xem chi tiết và phê duyệt.
            </CardContent>
          ) : (
            <>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>{selected.question.code}</CardTitle>
                    <CardDescription>
                      {selected.department_name} • {selected.class_name} •{" "}
                      {selected.subject_name}
                      {selected.topic_name ? ` • ${selected.topic_name}` : ""}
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
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                  <div className="text-xs font-semibold uppercase text-amber-800">
                    Thông tin chuyển cấp lên Cha
                  </div>
                  <div className="mt-1">
                    <strong>Người chuyển:</strong> {selected.escalator_name} (
                    {new Date(selected.escalation.created_at).toLocaleString(
                      "vi-VN"
                    )}
                    )
                  </div>
                  <div className="mt-1">
                    <strong>Người tạo câu hỏi:</strong> {selected.creator_name}
                  </div>
                  <div className="mt-1">
                    <strong>Lý do chuyển cấp:</strong>{" "}
                    {selected.escalation.reason}
                  </div>
                </div>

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
                      </li>
                    ))}
                  </ul>
                )}

                {selected.step1History.length > 0 && (
                  <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-700 space-y-1">
                    <div className="font-semibold text-slate-900">
                      Lịch sử phê duyệt cấp trước:
                    </div>
                    {selected.step1History.map((h) => (
                      <div key={h.id}>
                        • Bước {h.step_number} —{" "}
                        <strong>{h.reviewer_name}</strong>:{" "}
                        {h.reason || "Đã xử lý"}
                      </div>
                    ))}
                  </div>
                )}

                {!selected.can_actor_review ? (
                  <div className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>
                      {selected.cannot_review_reason ??
                        "Yêu cầu này đã được xử lý."}
                    </span>
                  </div>
                ) : (
                  <div className="space-y-3 border-t border-slate-100 pt-4">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-700">
                        Nhận xét / Lý do của Cha (bắt buộc khi Từ chối hoặc Yêu
                        cầu chỉnh sửa)
                      </label>
                      <textarea
                        rows={2}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Nhập nhận xét thần học / chuyên môn của Cha..."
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
                        Phê duyệt chính thức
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
                    </div>
                  </div>
                )}
              </CardContent>
            </>
          )}
        </Card>
      </div>
    </div>
  );
}

