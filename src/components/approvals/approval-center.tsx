"use client";

import React, { useState } from "react";
import type { ApprovalQueueItem } from "@/lib/services/approval-service";
import type { ClassRecord } from "@/types/domain";
import { DIFFICULTY_LABELS, QUESTION_TYPE_LABELS } from "@/lib/question-labels";
import { formatContentGroupLabel } from "@/lib/ui/labels";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DepartmentClassSelector } from "@/components/shared/department-class-selector";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { CheckCircle2, XCircle, RotateCw, ShieldAlert } from "lucide-react";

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
}

export function ApprovalCenter({
  initialStats,
  initialQueue,
  classes = [],
}: ApprovalCenterProps) {
  const [stats, setStats] = useState(initialStats);
  const [queue, setQueue] = useState<ApprovalQueueItem[]>(initialQueue);
  const [selectedId, setSelectedId] = useState<string>(
    initialQueue[0]?.submission.id ?? ""
  );
  const [stepFilter, setStepFilter] = useState<"ALL" | "STEP1" | "STEP2">("ALL");
  const [filterDeptId, setFilterDeptId] = useState("");
  const [filterClassId, setFilterClassId] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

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
        setError(data.details?.[0]?.message ?? data.error ?? "Xử lý thất bại.");
      } else {
        setReason("");
        if (action === "APPROVE") {
          setSuccess(
            data.finalApproved
              ? `Đã phê duyệt câu hỏi ${selected.question.code} vào Ngân hàng chính thức.`
              : `Đã duyệt Bước 1 cho câu hỏi ${selected.question.code}. Đang chuyển Cha phê duyệt Bước 2.`
          );
        } else if (action === "REQUEST_REVISION") {
          setSuccess(
            `Đã yêu cầu chỉnh sửa cho câu hỏi ${selected.question.code}.`
          );
        } else {
          setSuccess(`Đã từ chối câu hỏi ${selected.question.code}.`);
        }
        await refresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Trung tâm Phê duyệt Câu hỏi (QL-01)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Mọi câu hỏi đều phải qua kiểm duyệt trước khi sử dụng trong đề thi
          chính thức. Câu hỏi Giáo lý / Kinh Thánh / Thần học có bước duyệt bổ
          sung từ Cha.
        </p>
      </div>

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
                        — {selected.version.scripture_citation}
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

