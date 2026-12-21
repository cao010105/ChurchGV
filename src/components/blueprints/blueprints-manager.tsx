"use client";

import React, { useState } from "react";
import type {
  ClassRecord,
  DifficultyLevel,
  ExamType,
  LessonRecord,
  QuestionType,
  SubjectRecord,
  TopicRecord,
} from "@/types/domain";
import { filterLessonsByClass } from "@/lib/curriculum-filters";
import { detectHiepThongLevelFromLessons } from "@/lib/constants/hiep-thong-curriculum";
import { getQuestionGroupLabelFromType } from "@/lib/question-groups";
import type { BlueprintWithDetails } from "@/lib/services/blueprint-service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { DepartmentClassSelector } from "@/components/shared/department-class-selector";
import { useGlobalNotification } from "@/components/notifications/global-notification-provider";
import { GuidePanel } from "@/components/shared/guide-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";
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
import {
  Plus,
  Trash2,
  Pencil,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Printer,
  Download,
  X,
} from "lucide-react";

interface MatrixRowDraft {
  topic_id: string;
  difficulty_level: DifficultyLevel;
  question_type: QuestionType | "ANY";
  question_count: string;
  points_per_question: string;
}

interface BlueprintsManagerProps {
  initialBlueprints: BlueprintWithDetails[];
  classes: ClassRecord[];
  subjects: SubjectRecord[];
  lessons: LessonRecord[];
  topics: TopicRecord[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export function BlueprintsManager({
  initialBlueprints,
  classes,
  subjects,
  lessons,
  topics,
  canCreate,
  canEdit,
  canDelete,
}: BlueprintsManagerProps) {
  const [blueprints, setBlueprints] = useState(initialBlueprints);
  const [page, setPage] = useState(1);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [code, setCode] = useState("MT-HK1-01");
  const [title, setTitle] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [examType, setExamType] = useState<ExamType>("MIDTERM");
  const [totalPoints, setTotalPoints] = useState("10");
  const [durationMinutes, setDurationMinutes] = useState("45");
  const [rows, setRows] = useState<MatrixRowDraft[]>([
    {
      topic_id: "",
      difficulty_level: "REMEMBER",
      question_type: "SINGLE_CHOICE",
      question_count: "10",
      points_per_question: "0.5",
    },
    {
      topic_id: "",
      difficulty_level: "UNDERSTAND",
      question_type: "SHORT_ESSAY",
      question_count: "3",
      points_per_question: "1",
    },
    {
      topic_id: "",
      difficulty_level: "APPLY",
      question_type: "PASSAGE_SCRIPTURE",
      question_count: "1",
      points_per_question: "2",
    },
  ]);

  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [printBlueprint, setPrintBlueprint] =
    useState<BlueprintWithDetails | null>(null);
  const [error, setError] = useState<string | null>(null);

  function downloadBlueprintDoc(bp: BlueprintWithDetails) {
    const rowsHtml = bp.validation.cells
      .map(
        (c, i) => `
      <tr>
        <td style="border:1px solid #333;padding:6px 10px;text-align:center;">${i + 1}</td>
        <td style="border:1px solid #333;padding:6px 10px;">${getQuestionGroupLabelFromType(c.questionType)}</td>
        <td style="border:1px solid #333;padding:6px 10px;text-align:center;">${c.required}</td>
        <td style="border:1px solid #333;padding:6px 10px;text-align:center;">${c.points} điểm</td>
      </tr>`
      )
      .join("");
    const html = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>${bp.title}</title></head>
<body style="font-family:'Times New Roman',Times,serif;font-size:13pt;line-height:1.45;padding:20px;">
  <div style="text-align:center;margin-bottom:16px;">
    <div style="font-weight:bold;text-transform:uppercase;">GIÁO XỨ GÒ VẤP — BAN GIÁO LÝ</div>
    <h2 style="margin:6px 0;text-transform:uppercase;">MA TRẬN ĐỀ THI: ${bp.title}</h2>
    <div style="font-size:12pt;">Mã: <strong>${bp.code}</strong> • Lớp: <strong>${bp.class_name}</strong> • Môn: <strong>${bp.subject_name}</strong></div>
    <div style="font-size:12pt;">Thời gian: <strong>${bp.duration_minutes} phút</strong> • Tổng số câu: <strong>${bp.validation.totalQuestions} câu</strong> • Tổng điểm: <strong>${bp.total_points} điểm</strong></div>
  </div>
  <table style="width:100%;border-collapse:collapse;font-size:12pt;">
    <thead>
      <tr style="background:#f1f5f9;">
        <th style="border:1px solid #333;padding:6px 10px;">STT</th>
        <th style="border:1px solid #333;padding:6px 10px;text-align:left;">Loại câu hỏi</th>
        <th style="border:1px solid #333;padding:6px 10px;">Số câu</th>
        <th style="border:1px solid #333;padding:6px 10px;">Số điểm</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
      <tr style="font-weight:bold;background:#f8fafc;">
        <td colspan="2" style="border:1px solid #333;padding:6px 10px;text-align:right;">TỔNG CỘNG</td>
        <td style="border:1px solid #333;padding:6px 10px;text-align:center;">${bp.validation.totalQuestions} câu</td>
        <td style="border:1px solid #333;padding:6px 10px;text-align:center;">${bp.total_points} điểm</td>
      </tr>
    </tbody>
  </table>
</body>
</html>`;
    const blob = new Blob(["\ufeff", html], {
      type: "application/msword;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${bp.code || "ma-tran-de-thi"}.doc`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
  const [success, setSuccess] = useState<string | null>(null);
  const { notifySuccess, notifyError, confirm } = useGlobalNotification();

  const pagedBlueprints = paginateItems(blueprints, page, DEFAULT_PAGE_SIZE);

  function resetForm() {
    setEditingId(null);
    setCode("MT-HK1-01");
    setTitle("");
    setDepartmentId("");
    setClassId("");
    setSubjectId(subjects[0]?.id ?? "");
    setExamType("MIDTERM");
    setTotalPoints("10");
    setDurationMinutes("45");
    setRows([
      {
        topic_id: "",
        difficulty_level: "REMEMBER",
        question_type: "SINGLE_CHOICE",
        question_count: "10",
        points_per_question: "0.5",
      },
      {
        topic_id: "",
        difficulty_level: "UNDERSTAND",
        question_type: "SHORT_ESSAY",
        question_count: "3",
        points_per_question: "1",
      },
      {
        topic_id: "",
        difficulty_level: "APPLY",
        question_type: "PASSAGE_SCRIPTURE",
        question_count: "1",
        points_per_question: "2",
      },
    ]);
  }

  function startEdit(bp: BlueprintWithDetails) {
    setError(null);
    setSuccess(null);
    const cls = classes.find((c) => c.id === bp.class_id);
    setEditingId(bp.id);
    setCode(bp.code);
    setTitle(bp.title);
    setDepartmentId(cls?.parent_id ?? "");
    setClassId(bp.class_id);
    setSubjectId(bp.subject_id);
    setExamType(bp.exam_type);
    setTotalPoints(String(bp.total_points));
    setDurationMinutes(String(bp.duration_minutes));
    setRows(
      bp.items.length > 0
        ? bp.items.map((item) => ({
            topic_id: item.topic_id,
            difficulty_level: item.difficulty_level,
            question_type: item.question_type,
            question_count: String(item.question_count),
            points_per_question: String(item.points_per_question),
          }))
        : [
            {
              topic_id: topics[0]?.id ?? "",
              difficulty_level: "REMEMBER",
              question_type: "ANY",
              question_count: "1",
              points_per_question: "1",
            },
          ]
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const classAllLessons = filterLessonsByClass(lessons, classId);
  const detectedHiepThongLevel =
    departmentId && classId
      ? detectHiepThongLevelFromLessons(classAllLessons)
      : null;

  function handleDepartmentChange(nextDeptId: string) {
    setDepartmentId(nextDeptId);
    setClassId("");
  }

  function handleClassChange(nextClassId: string) {
    setClassId(nextClassId);
  }

  function handleSubjectChange(nextSubjectId: string) {
    setSubjectId(nextSubjectId);
  }

  const previewTotalQ = rows.reduce(
    (s, r) => s + (Number(r.question_count) || 0),
    0
  );
  const previewTotalPts = Number(
    rows
      .reduce(
        (s, r) =>
          s + (Number(r.question_count) || 0) * (Number(r.points_per_question) || 0),
        0
      )
      .toFixed(2)
  );

  async function refresh() {
    const res = await fetch("/api/blueprints");
    if (res.ok) {
      const data = await res.json();
      setBlueprints(data.blueprints);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const isEditing = Boolean(editingId);
      const url = isEditing ? `/api/blueprints/${editingId}` : "/api/blueprints";
      const res = await fetch(url, {
        method: isEditing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          title,
          department_id: departmentId,
          class_id: classId,
          subject_id: subjectId,
          exam_type: examType,
          total_points: Number(totalPoints),
          duration_minutes: Number(durationMinutes),
          items: rows.map((r) => ({
            topic_id: r.topic_id,
            difficulty_level: r.difficulty_level,
            question_type: r.question_type,
            question_count: Number(r.question_count),
            points_per_question: Number(r.points_per_question),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg =
          data.details?.[0]?.message ??
          data.error ??
          (isEditing ? "Cập nhật ma trận thất bại." : "Tạo ma trận thất bại.");
        setError(msg);
        notifyError({
          title: isEditing ? "Cập nhật ma trận thất bại" : "Tạo ma trận thất bại",
          message: msg,
          nextStepText: "Dữ liệu bạn đã nhập vẫn được giữ nguyên.",
        });
      } else {
        resetForm();
        const msg = isEditing
          ? `Đã cập nhật ma trận "${data.blueprint.title}". Vui lòng kiểm tra lại và xác nhận ma trận.`
          : `Đã tạo ma trận "${data.blueprint.title}". Hãy kiểm tra đối chiếu kho câu hỏi đã duyệt và xác nhận ma trận.`;
        setSuccess(msg);
        notifySuccess({
          title: isEditing
            ? "Cập nhật ma trận thành công!"
            : "Tạo ma trận đề thi thành công!",
          message: msg,
          details: [
            { label: "Tên ma trận", value: data.blueprint.title },
            { label: "Mã ma trận", value: data.blueprint.code },
            { label: "Tổng điểm", value: `${data.blueprint.total_points} điểm` },
          ],
          statusText: "Ma trận đã được lưu vào hệ thống.",
        });
        await refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(bp: BlueprintWithDetails) {
    const ok = await confirm({
      title: "Xác nhận xóa Ma trận đề thi",
      message: `Bạn có chắc chắn muốn xóa ma trận "${bp.title}" không? Thao tác này không thể hoàn tác.`,
      confirmLabel: "Xóa ma trận",
      cancelLabel: "Hủy bỏ",
      variant: "destructive",
    });
    if (!ok) {
      return;
    }
    setError(null);
    setSuccess(null);
    setDeletingId(bp.id);
    try {
      const res = await fetch(`/api/blueprints/${bp.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error ?? "Không thể xóa ma trận.";
        setError(msg);
        notifyError({ title: "Không thể xóa ma trận", message: msg });
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        if (editingId === bp.id) resetForm();
        setSuccess(`Đã xóa ma trận "${bp.title}".`);
        notifySuccess({
          title: "Đã xóa ma trận thành công!",
          message: `Đã xóa ma trận "${bp.title}" khỏi hệ thống.`,
        });
        await refresh();
      }
    } finally {
      setDeletingId(null);
    }
  }

  async function handleConfirm(id: string) {
    setError(null);
    setSuccess(null);
    const res = await fetch(`/api/blueprints/${id}/validate`, {
      method: "POST",
    });
    const data = await res.json();
    if (!res.ok) {
      const msg = data.error ?? "Không thể xác nhận ma trận.";
      setError(msg);
      notifyError({ title: "Ma trận chưa đủ điều kiện xác nhận", message: msg });
    } else {
      const msg = "Ma trận hợp lệ 100% và đã được xác nhận để tạo đề thi!";
      setSuccess(msg);
      notifySuccess({
        title: "Xác nhận Ma trận thành công!",
        message: msg,
        statusText: "Bạn đã có thể dùng ma trận này để sinh đề thi chính thức.",
      });
      await refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Quản lý &amp; Kiểm tra Ma trận Đề thi
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Ma trận được dùng làm điều kiện thực tế khi tạo đề thi. Hệ thống tự
          động đối chiếu từng ô ma trận với kho câu hỏi đã phê duyệt.
        </p>
      </div>

      <GuidePanel {...PAGE_GUIDES.blueprints} />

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

      {(canCreate || (editingId && canEdit)) && (
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
            <div>
              <CardTitle>
                {editingId ? "Chỉnh sửa Ma trận Đề thi" : "Tạo Ma trận Đề thi mới"}
              </CardTitle>
              <CardDescription>
                Cấu hình số câu theo Chủ đề × Mức độ × Loại câu hỏi × Điểm mỗi
                câu.
              </CardDescription>
            </div>
            {editingId && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={resetForm}
              >
                <X className="h-4 w-4" />
                Hủy chỉnh sửa
              </Button>
            )}
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid gap-3 md:grid-cols-3 lg:grid-cols-6">
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Mã ma trận"
                  required
                />
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Tên ma trận (VD: Giữa kỳ 1 - Thêm sức 1)"
                  required
                  className="md:col-span-2 lg:col-span-3"
                />
                <select
                  value={subjectId}
                  disabled={!departmentId || !classId}
                  onChange={(e) => handleSubjectChange(e.target.value)}
                  className="h-10 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  value={examType}
                  onChange={(e) => setExamType(e.target.value as ExamType)}
                  className="h-10 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-sm"
                >
                  <option value="QUIZ_15">Kiểm tra 15 phút</option>
                  <option value="MIDTERM">Kiểm tra giữa kỳ</option>
                  <option value="FINAL">Kiểm tra cuối kỳ</option>
                  <option value="CUSTOM">Tùy chỉnh</option>
                </select>
              </div>

              <DepartmentClassSelector
                departmentId={departmentId}
                classId={classId}
                onDepartmentChange={handleDepartmentChange}
                onClassChange={handleClassChange}
                allClasses={classes}
                required
              />

              {departmentId && classId && (
                <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
                  {detectedHiepThongLevel ? (
                    <span>
                      Lớp đang học: <strong>{detectedHiepThongLevel.name}</strong> ({classAllLessons.length} bài học)
                    </span>
                  ) : (
                    <span className="text-amber-800">
                      Lớp này chưa gắn chương trình Giáo Lý Hiệp Thông.
                    </span>
                  )}
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Tổng điểm mục tiêu
                  </label>
                  <Input
                    type="number"
                    step="0.5"
                    value={totalPoints}
                    onChange={(e) => setTotalPoints(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Thời gian làm bài (phút)
                  </label>
                  <Input
                    type="number"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                  />
                </div>
                <div className="flex items-end justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                  <span>
                    Tổng cấu hình: <strong>{previewTotalQ} câu</strong>
                  </span>
                  <span
                    className={
                      Math.abs(previewTotalPts - Number(totalPoints)) > 0.01
                        ? "font-semibold text-rose-700"
                        : "font-semibold text-emerald-700"
                    }
                  >
                    {previewTotalPts} / {totalPoints} điểm
                  </span>
                </div>
              </div>

              {/* Matrix Rows: chỉ hiển thị Loại câu, Số câu và Số điểm */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase text-slate-500">
                    Cấu hình Số câu và Số điểm theo loại câu hỏi
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setRows((prev) => [
                        ...prev,
                        {
                          topic_id: "",
                          difficulty_level: "REMEMBER",
                          question_type: "SINGLE_CHOICE",
                          question_count: "5",
                          points_per_question: "1",
                        },
                      ])
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Thêm dòng
                  </Button>
                </div>

                {!departmentId || !classId ? (
                  <p className="text-xs text-amber-700">
                    Vui lòng chọn Ngành và Lớp trước khi lưu Ma trận đề thi.
                  </p>
                ) : null}

                <div className="hidden grid-cols-12 gap-2 px-2.5 text-[11px] font-semibold uppercase text-slate-500 sm:grid">
                  <div className="sm:col-span-5">Loại câu hỏi</div>
                  <div className="sm:col-span-2">Số câu</div>
                  <div className="sm:col-span-2">Điểm / câu</div>
                  <div className="sm:col-span-2">Thành tiền điểm</div>
                  <div className="sm:col-span-1 text-right">Xóa</div>
                </div>

                {rows.map((r, idx) => {
                  const rowPoints = Number(
                    (
                      (Number(r.question_count) || 0) *
                      (Number(r.points_per_question) || 0)
                    ).toFixed(2)
                  );
                  return (
                    <div
                      key={idx}
                      className="grid items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 sm:grid-cols-12"
                    >
                      <select
                        value={r.question_type}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? {
                                    ...x,
                                    question_type: e.target.value as
                                      | QuestionType
                                      | "ANY",
                                  }
                                : x
                            )
                          )
                        }
                        className="h-9 rounded-md border border-slate-300 bg-white px-2 text-xs font-medium sm:col-span-5"
                      >
                        <option value="SINGLE_CHOICE">Trắc nghiệm</option>
                        <option value="SHORT_ESSAY">Tự luận</option>
                        <option value="PASSAGE_SCRIPTURE">Câu Kinh</option>
                        <option value="ANY">Tất cả loại câu</option>
                      </select>

                      <Input
                        type="number"
                        min={1}
                        value={r.question_count}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? { ...x, question_count: e.target.value }
                                : x
                            )
                          )
                        }
                        className="h-9 text-xs sm:col-span-2"
                        title="Số câu"
                      />

                      <Input
                        type="number"
                        step="0.25"
                        min="0.25"
                        value={r.points_per_question}
                        onChange={(e) =>
                          setRows((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? { ...x, points_per_question: e.target.value }
                                : x
                            )
                          )
                        }
                        className="h-9 text-xs sm:col-span-2"
                        title="Điểm/câu"
                      />

                      <div className="text-xs font-semibold text-blue-900 sm:col-span-2">
                        {rowPoints} điểm
                      </div>

                      <div className="flex items-center justify-end sm:col-span-1">
                        {rows.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setRows((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-1.5 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button type="submit" disabled={loading}>
                  {loading
                    ? "Đang lưu..."
                    : editingId
                      ? "Lưu thay đổi Ma trận"
                      : "Lưu Ma trận Đề thi"}
                </Button>
                {editingId && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={resetForm}
                  >
                    Hủy
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Existing Blueprints + Live Validation */}
      <div className="space-y-4">
        {blueprints.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-slate-500">
              Chưa có ma trận đề thi nào. Hãy tạo Chủ đề ở mục Chương trình học
              rồi tạo Ma trận phía trên.
            </CardContent>
          </Card>
        ) : (
          <>
          {pagedBlueprints.items.map((bp) => (
            <Card key={bp.id}>
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle>{bp.title}</CardTitle>
                    <Badge
                      variant={
                        bp.status === "VALIDATED"
                          ? "success"
                          : bp.validation.valid
                            ? "warning"
                            : "danger"
                      }
                    >
                      {bp.status === "VALIDATED"
                        ? "Đã xác nhận"
                        : bp.validation.valid
                          ? "Đủ điều kiện xác nhận"
                          : "Chưa hợp lệ / Thiếu câu duyệt"}
                    </Badge>
                  </div>
                  <CardDescription>
                    {bp.class_name} • {bp.subject_name} •{" "}
                    {bp.validation.totalQuestions} câu • {bp.total_points} điểm
                    • {bp.duration_minutes} phút
                  </CardDescription>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setPrintBlueprint(bp)}
                  >
                    <Printer className="h-4 w-4" />
                    In A4
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => downloadBlueprintDoc(bp)}
                  >
                    <Download className="h-4 w-4" />
                    Tải file
                  </Button>
                  {canEdit && bp.status !== "VALIDATED" && (
                    <Button
                      size="sm"
                      disabled={!bp.validation.valid}
                      onClick={() => handleConfirm(bp.id)}
                    >
                      <ShieldCheck className="h-4 w-4" />
                      Xác nhận Ma trận
                    </Button>
                  )}
                  {canEdit && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => startEdit(bp)}
                    >
                      <Pencil className="h-4 w-4" />
                      Sửa
                    </Button>
                  )}
                  {canDelete && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-rose-200 text-rose-700 hover:bg-rose-50"
                      disabled={deletingId === bp.id}
                      onClick={() => handleDelete(bp)}
                    >
                      <Trash2 className="h-4 w-4" />
                      {deletingId === bp.id ? "Đang xóa..." : "Xóa"}
                    </Button>
                  )}
                </div>
              </CardHeader>

              <CardContent className="space-y-4">
                {/* Matrix Cells Table: chỉ hiển thị Loại câu, Số câu và Số điểm */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 uppercase text-slate-500">
                        <th className="py-2 pr-3">Loại câu hỏi</th>
                        <th className="py-2 pr-3">Số câu</th>
                        <th className="py-2 pr-3">Kho đã duyệt</th>
                        <th className="py-2 pr-3">Số điểm</th>
                        <th className="py-2">Kiểm tra</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bp.validation.cells.map((cell) => (
                        <tr key={cell.itemId}>
                          <td className="py-2 pr-3 font-medium text-slate-900">
                            {getQuestionGroupLabelFromType(cell.questionType)}
                          </td>
                          <td className="py-2 pr-3 font-semibold">
                            {cell.required} câu
                          </td>
                          <td className="py-2 pr-3">{cell.availableApproved} câu</td>
                          <td className="py-2 pr-3 font-semibold text-blue-900">
                            {cell.points} điểm
                          </td>
                          <td className="py-2">
                            {cell.missing === 0 ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700">
                                <CheckCircle2 className="h-3.5 w-3.5" /> Đủ câu
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-medium text-rose-700">
                                <AlertTriangle className="h-3.5 w-3.5" /> Thiếu{" "}
                                {cell.missing} câu
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {bp.validation.errors.length > 0 && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                    <div className="font-semibold">
                      Lỗi chặn xác nhận ma trận:
                    </div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4">
                      {bp.validation.errors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
          <Pagination
            page={pagedBlueprints.page}
            pageSize={DEFAULT_PAGE_SIZE}
            total={pagedBlueprints.total}
            onPageChange={setPage}
          />
          </>
        )}
      </div>

      {printBlueprint && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 print:static print:bg-white print:p-0">
          <style jsx global>{`
            @media print {
              body * {
                visibility: hidden !important;
              }
              .blueprint-print-area,
              .blueprint-print-area * {
                visibility: visible !important;
              }
              .blueprint-print-area {
                position: absolute !important;
                left: 0 !important;
                top: 0 !important;
                width: 100% !important;
                margin: 0 !important;
                padding: 14mm !important;
              }
            }
          `}</style>
          <div className="w-full max-w-[210mm] rounded-xl bg-white shadow-2xl print:max-w-none print:shadow-none">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3 print:hidden">
              <div className="text-sm font-bold text-slate-900">
                Xem trước In Ma trận — {printBlueprint.title}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => downloadBlueprintDoc(printBlueprint)}
                >
                  <Download className="h-4 w-4" />
                  Tải file (.doc)
                </Button>
                <Button size="sm" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" />
                  In ngay (A4)
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPrintBlueprint(null)}
                >
                  <X className="h-4 w-4" />
                  Đóng
                </Button>
              </div>
            </div>
            <div
              className="blueprint-print-area bg-white p-8 text-slate-900"
              style={{ fontFamily: '"Times New Roman", Times, serif' }}
            >
              <div className="mb-5 border-b-2 border-slate-800 pb-3 text-center">
                <div className="text-sm font-bold uppercase">
                  GIÁO XỨ GÒ VẤP — BAN GIÁO LÝ
                </div>
                <h2 className="mt-1 text-lg font-bold uppercase">
                  MA TRẬN ĐỀ THI: {printBlueprint.title}
                </h2>
                <div className="mt-1 text-xs">
                  Mã: <strong>{printBlueprint.code}</strong> • Lớp:{" "}
                  <strong>{printBlueprint.class_name}</strong> • Môn:{" "}
                  <strong>{printBlueprint.subject_name}</strong>
                </div>
                <div className="mt-0.5 text-xs">
                  Thời gian: <strong>{printBlueprint.duration_minutes} phút</strong>{" "}
                  • Tổng số câu:{" "}
                  <strong>{printBlueprint.validation.totalQuestions} câu</strong> •
                  Tổng điểm: <strong>{printBlueprint.total_points} điểm</strong>
                </div>
              </div>
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-700 px-3 py-2 text-center">
                      STT
                    </th>
                    <th className="border border-slate-700 px-3 py-2 text-left">
                      Loại câu hỏi
                    </th>
                    <th className="border border-slate-700 px-3 py-2 text-center">
                      Số câu
                    </th>
                    <th className="border border-slate-700 px-3 py-2 text-center">
                      Số điểm
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {printBlueprint.validation.cells.map((cell, i) => (
                    <tr key={cell.itemId}>
                      <td className="border border-slate-700 px-3 py-2 text-center">
                        {i + 1}
                      </td>
                      <td className="border border-slate-700 px-3 py-2">
                        {getQuestionGroupLabelFromType(cell.questionType)}
                      </td>
                      <td className="border border-slate-700 px-3 py-2 text-center font-semibold">
                        {cell.required}
                      </td>
                      <td className="border border-slate-700 px-3 py-2 text-center font-semibold">
                        {cell.points} điểm
                      </td>
                    </tr>
                  ))}
                  <tr className="bg-slate-50 font-bold">
                    <td
                      colSpan={2}
                      className="border border-slate-700 px-3 py-2 text-right"
                    >
                      TỔNG CỘNG
                    </td>
                    <td className="border border-slate-700 px-3 py-2 text-center">
                      {printBlueprint.validation.totalQuestions} câu
                    </td>
                    <td className="border border-slate-700 px-3 py-2 text-center">
                      {printBlueprint.total_points} điểm
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

