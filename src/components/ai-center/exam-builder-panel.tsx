"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { ClassRecord, ExamType, SubjectRecord } from "@/types/domain";
import { DIFFICULTY_LABELS } from "@/lib/question-labels";
import { formatQuestionTypeLabel } from "@/lib/ui/labels";
import type { ProposeBlueprintOutput } from "@/modules/ai-core/agents/exam-builder-agent";
import { DepartmentClassSelector } from "@/components/shared/department-class-selector";
import { useGlobalNotification } from "@/components/notifications/global-notification-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  FileSpreadsheet,
  FilePlus2,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
} from "lucide-react";

interface ExamBuilderPanelProps {
  classes: ClassRecord[];
  subjects: SubjectRecord[];
  onActivityRecorded?: () => void;
}

interface BuiltExamPayload {
  exam: {
    id: string;
    code: string;
    title: string;
  };
  equivalenceReport: Array<{
    versionId: string;
    examCode: string;
    variantLabel: string;
    questionCount: number;
    totalPoints: number;
    allSnapshotsFrozen: boolean;
  }>;
}

export function ExamBuilderPanel({
  classes,
  subjects,
  onActivityRecorded,
}: ExamBuilderPanelProps) {
  const [departmentId, setDepartmentId] = useState("");
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [examType, setExamType] = useState<ExamType>("MIDTERM");
  const [totalQuestions, setTotalQuestions] = useState("10");
  const [totalPoints, setTotalPoints] = useState("10");
  const [durationMinutes, setDurationMinutes] = useState("45");
  const [variantCount, setVariantCount] = useState("2");

  const [proposal, setProposal] = useState<ProposeBlueprintOutput | null>(null);
  const [built, setBuilt] = useState<BuiltExamPayload | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const { notifySuccess, notifyError, confirm } = useGlobalNotification();

  async function handlePropose(saveAsDraft: boolean) {
    setError(null);
    setSuccess(null);
    if (!departmentId || !classId || !subjectId) {
      setError("Vui lòng chọn đầy đủ Ngành → Lớp và Môn học.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/ai/create-blueprint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          department_id: departmentId,
          class_id: classId,
          subject_id: subjectId,
          title: title.trim() || undefined,
          exam_type: examType,
          total_questions: Number(totalQuestions) || 10,
          total_points: Number(totalPoints) || 10,
          duration_minutes: Number(durationMinutes) || 45,
          save_as_draft: saveAsDraft,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể đề xuất ma trận đề thi.");
      } else {
        setProposal(data.result);
        if (saveAsDraft && data.result.savedBlueprintId) {
          setSuccess(
            "Đã lưu Ma trận Đề thi nháp thành công. Bạn có thể xem và xác nhận tại mục Ma trận đề thi."
          );
        }
        onActivityRecorded?.();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleBuildExam() {
    setError(null);
    setSuccess(null);
    if (!departmentId || !classId || !subjectId) {
      setError("Vui lòng chọn đầy đủ Ngành → Lớp và Môn học.");
      return;
    }
    if (!title.trim()) {
      setError("Vui lòng nhập Tên đề thi trước khi tạo đề.");
      return;
    }
    const ok = await confirm({
      title: "Xác nhận tạo đề thi chính thức?",
      message: `Tạo đề thi "${title.trim()}" gồm ${variantCount} mã đề độc lập từ kho câu hỏi đã phê duyệt?`,
      confirmLabel: "Tạo đề thi",
      cancelLabel: "Hủy",
    });
    if (!ok) {
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/ai/build-exam", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          department_id: departmentId,
          class_id: classId,
          subject_id: subjectId,
          title: title.trim(),
          exam_type: examType,
          duration_minutes: Number(durationMinutes) || 45,
          total_points: Number(totalPoints) || 10,
          question_count: Number(totalQuestions) || 10,
          variant_count: Number(variantCount) || 2,
          blueprint_id: proposal?.savedBlueprintId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg =
          data.error ?? "Không thể tạo đề thi từ kho đã phê duyệt.";
        setError(msg);
        notifyError({ title: "Tạo đề thi thất bại", message: msg });
      } else {
        setBuilt(data.result);
        const msg = `Đã tạo thành công đề thi "${data.result.exam.title}" gồm ${data.result.equivalenceReport.length} mã đề độc lập!`;
        setSuccess(msg);
        notifySuccess({
          title: "Tạo đề thi thành công!",
          message: msg,
          details: [
            { label: "Tên đề thi", value: data.result.exam.title },
            { label: "Số mã đề", value: `${data.result.equivalenceReport.length} mã đề` },
          ],
          actions: [
            {
              label: "Mở Biên tập & In đề",
              href: `/exams/${data.result.exam.id}/editor`,
            },
          ],
        });
        onActivityRecorded?.();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle>Trợ lý Xây dựng Ma trận &amp; Tạo Đề thi Thông minh</CardTitle>
          <CardDescription>
            Tự động phân bổ 4 mức độ nhận thức, đối chiếu kho câu hỏi đã phê
            duyệt và tạo nhiều phiên bản mã đề (A/B/C/D) với bản lưu cố định an
            toàn.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div className="rounded-[var(--radius-md)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-soft)] p-3 text-sm text-[var(--color-danger)]">
              {error}
            </div>
          )}
          {success && (
            <div className="rounded-[var(--radius-md)] border border-[var(--color-success)]/30 bg-[var(--color-success-soft)] p-3 text-sm text-[var(--color-success)]">
              {success}
            </div>
          )}

          <DepartmentClassSelector
            departmentId={departmentId}
            classId={classId}
            onDepartmentChange={(d) => {
              setDepartmentId(d);
              setClassId("");
            }}
            onClassChange={setClassId}
            allClasses={classes}
            required
          />

          <div className="grid gap-3 md:grid-cols-3">
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="h-10 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
            >
              <option value="">-- Chọn môn học --</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Tên đề thi (VD: Thi Học Kỳ I - Giáo Lý)"
              className="md:col-span-2"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <select
              value={examType}
              onChange={(e) => setExamType(e.target.value as ExamType)}
              className="h-10 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
            >
              <option value="QUIZ_15">Kiểm tra 15 phút</option>
              <option value="MIDTERM">Thi Giữa kỳ</option>
              <option value="FINAL">Thi Học kỳ</option>
              <option value="CUSTOM">Tùy chỉnh</option>
            </select>

            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-text-secondary)]">
                Tổng số câu
              </label>
              <Input
                type="number"
                min={1}
                max={100}
                value={totalQuestions}
                onChange={(e) => setTotalQuestions(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-text-secondary)]">
                Tổng điểm
              </label>
              <Input
                type="number"
                step="0.5"
                min={1}
                value={totalPoints}
                onChange={(e) => setTotalPoints(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-text-secondary)]">
                Thời gian (phút)
              </label>
              <Input
                type="number"
                min={5}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-[var(--color-text-secondary)]">
                Số phiên bản đề (1-4)
              </label>
              <Input
                type="number"
                min={1}
                max={4}
                value={variantCount}
                onChange={(e) => setVariantCount(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => handlePropose(false)}
            >
              <FileSpreadsheet className="h-4 w-4" />
              {busy ? "Đang tính toán..." : "Gợi ý Ma trận từ kho đã duyệt"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => handlePropose(true)}
            >
              Lưu thành Ma trận Đề thi
            </Button>
            <Button type="button" disabled={busy} onClick={handleBuildExam}>
              <FilePlus2 className="h-4 w-4" />
              Tạo Đề thi ngay (A/B/C/D)
            </Button>
          </div>
        </CardContent>
      </Card>

      {proposal && (
        <Card>
          <CardHeader>
            <CardTitle>
              Ma trận Đề xuất ({proposal.totalQuestions} câu • {proposal.totalPoints} điểm)
            </CardTitle>
            <CardDescription>
              {proposal.className} • {proposal.subjectName} • Hiện có{" "}
              <strong>{proposal.totalApprovedAvailable}</strong> câu hỏi đã phê
              duyệt phù hợp
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--color-border)] uppercase text-[var(--color-text-secondary)]">
                    <th className="py-2 pr-3">Chủ đề</th>
                    <th className="py-2 pr-3">Mức độ</th>
                    <th className="py-2 pr-3">Loại câu</th>
                    <th className="py-2 pr-3">Cần</th>
                    <th className="py-2 pr-3">Kho đã duyệt</th>
                    <th className="py-2 pr-3">Điểm</th>
                    <th className="py-2">Đánh giá</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-border)]/70">
                  {proposal.rows.map((r, idx) => (
                    <tr key={idx}>
                      <td className="py-2 pr-3 font-medium">{r.topic_name}</td>
                      <td className="py-2 pr-3">
                        {DIFFICULTY_LABELS[r.difficulty_level]}
                      </td>
                      <td className="py-2 pr-3">
                        {formatQuestionTypeLabel(r.question_type)}
                      </td>
                      <td className="py-2 pr-3 font-semibold">
                        {r.question_count}
                      </td>
                      <td className="py-2 pr-3">{r.available_approved}</td>
                      <td className="py-2 pr-3">{r.total_points}đ</td>
                      <td className="py-2">
                        {r.missing === 0 ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Đủ câu
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-700">
                            <AlertTriangle className="h-3.5 w-3.5" /> Thiếu{" "}
                            {r.missing} câu
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {proposal.warnings.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                <div className="font-semibold">Cảnh báo kho câu hỏi:</div>
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {proposal.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {built && (
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
            <div>
              <CardTitle>Đã tạo Đề thi: {built.exam.title}</CardTitle>
              <CardDescription>
                Tất cả các phiên bản mã đề đã được kiểm tra cân bằng và khóa bản
                lưu cố định an toàn.
              </CardDescription>
            </div>
            <Link href={`/exams/${built.exam.id}/editor`}>
              <Button size="sm">
                <ExternalLink className="h-4 w-4" />
                Mở Trình biên tập &amp; Xuất Word/PDF
              </Button>
            </Link>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {built.equivalenceReport.map((v) => (
              <div
                key={v.versionId}
                className="rounded-md border border-[var(--color-border)] p-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold">
                    {v.variantLabel} (Mã {v.examCode})
                  </span>
                  <Badge variant="success">Hợp lệ</Badge>
                </div>
                <div className="mt-1 text-[var(--color-text-secondary)]">
                  {v.questionCount} câu • {v.totalPoints} điểm
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
