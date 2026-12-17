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
import { filterTopicsByClass } from "@/lib/curriculum-filters";
import type { BlueprintWithDetails } from "@/lib/services/blueprint-service";
import { DIFFICULTY_LABELS, QUESTION_TYPE_LABELS } from "@/lib/question-labels";
import { formatQuestionTypeLabel } from "@/lib/ui/labels";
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
      question_type: "ANY",
      question_count: "5",
      points_per_question: "1",
    },
    {
      topic_id: "",
      difficulty_level: "UNDERSTAND",
      question_type: "ANY",
      question_count: "5",
      points_per_question: "1",
    },
  ]);

  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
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
        question_type: "ANY",
        question_count: "5",
        points_per_question: "1",
      },
      {
        topic_id: "",
        difficulty_level: "UNDERSTAND",
        question_type: "ANY",
        question_count: "5",
        points_per_question: "1",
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

  const classTopics = filterTopicsByClass(topics, lessons, classId, subjectId);

  function clearRowTopicsForNewSelection(nextClassId: string, nextSubjectId: string) {
    const allowedIds = new Set(
      filterTopicsByClass(topics, lessons, nextClassId, nextSubjectId).map(
        (t) => t.id
      )
    );
    setRows((prev) =>
      prev.map((row) =>
        row.topic_id && !allowedIds.has(row.topic_id)
          ? { ...row, topic_id: "" }
          : row
      )
    );
  }

  function handleDepartmentChange(nextDeptId: string) {
    setDepartmentId(nextDeptId);
    setClassId("");
    setRows((prev) => prev.map((row) => ({ ...row, topic_id: "" })));
  }

  function handleClassChange(nextClassId: string) {
    setClassId(nextClassId);
    clearRowTopicsForNewSelection(nextClassId, subjectId);
  }

  function handleSubjectChange(nextSubjectId: string) {
    setSubjectId(nextSubjectId);
    clearRowTopicsForNewSelection(classId, nextSubjectId);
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
                  onChange={(e) => handleSubjectChange(e.target.value)}
                  className="h-10 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 text-sm"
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

              {/* Matrix Rows */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase text-slate-500">
                    Các dòng phân bổ ma trận
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setRows((prev) => [
                        ...prev,
                        {
                          topic_id: classTopics[0]?.id ?? "",
                          difficulty_level: "REMEMBER",
                          question_type: "ANY",
                          question_count: "1",
                          points_per_question: "1",
                        },
                      ])
                    }
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Thêm dòng
                  </Button>
                </div>

                {!classId && (
                  <p className="text-xs text-amber-700">
                    Vui lòng chọn Ngành và Lớp trước để tải danh sách chủ đề của lớp đó.
                  </p>
                )}
                {classId && classTopics.length === 0 && (
                  <p className="text-xs text-amber-700">
                    Lớp này hiện chưa có chủ đề nào. Vui lòng vào Chương trình học → Chủ đề để thêm chủ đề gắn với bài học của lớp này.
                  </p>
                )}

                {rows.map((r, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50/60 p-2.5 sm:grid-cols-12"
                  >
                    <select
                      value={r.topic_id}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, topic_id: e.target.value } : x
                          )
                        )
                      }
                      disabled={!classId || classTopics.length === 0}
                      required
                      className="h-9 rounded-md border border-slate-300 bg-white px-2 text-xs disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 sm:col-span-4"
                    >
                      <option value="">
                        {!classId
                          ? "-- Vui lòng chọn lớp trước --"
                          : classTopics.length === 0
                            ? "-- Lớp này chưa có chủ đề --"
                            : "-- Chọn Chủ đề --"}
                      </option>
                      {classTopics.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>

                    <select
                      value={r.difficulty_level}
                      onChange={(e) =>
                        setRows((prev) =>
                          prev.map((x, i) =>
                            i === idx
                              ? {
                                  ...x,
                                  difficulty_level: e.target
                                    .value as DifficultyLevel,
                                }
                              : x
                          )
                        )
                      }
                      className="h-9 rounded-md border border-slate-300 bg-white px-2 text-xs sm:col-span-2"
                    >
                      {(Object.keys(DIFFICULTY_LABELS) as DifficultyLevel[]).map(
                        (k) => (
                          <option key={k} value={k}>
                            {DIFFICULTY_LABELS[k]}
                          </option>
                        )
                      )}
                    </select>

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
                      className="h-9 rounded-md border border-slate-300 bg-white px-2 text-xs sm:col-span-3"
                    >
                      <option value="ANY">Bất kỳ loại câu</option>
                      {(Object.keys(QUESTION_TYPE_LABELS) as QuestionType[]).map(
                        (k) => (
                          <option key={k} value={k}>
                            {QUESTION_TYPE_LABELS[k]}
                          </option>
                        )
                      )}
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
                      className="h-9 text-xs sm:col-span-1"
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
                      className="h-9 text-xs sm:col-span-1"
                      title="Điểm/câu"
                    />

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
                ))}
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
                {/* Difficulty Ratio Bar */}
                <div className="flex flex-wrap gap-2 text-xs">
                  {(Object.keys(DIFFICULTY_LABELS) as DifficultyLevel[]).map(
                    (lvl) => (
                      <Badge key={lvl} variant="muted">
                        {DIFFICULTY_LABELS[lvl]}:{" "}
                        {bp.validation.difficultyRatios[lvl].count} câu (
                        {bp.validation.difficultyRatios[lvl].percent}%)
                      </Badge>
                    )
                  )}
                </div>

                {/* Matrix Cells Table */}
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 uppercase text-slate-500">
                        <th className="py-2 pr-3">Chủ đề</th>
                        <th className="py-2 pr-3">Mức độ</th>
                        <th className="py-2 pr-3">Loại câu</th>
                        <th className="py-2 pr-3">Cần</th>
                        <th className="py-2 pr-3">Kho đã duyệt</th>
                        <th className="py-2 pr-3">Điểm</th>
                        <th className="py-2">Kiểm tra</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {bp.validation.cells.map((cell) => (
                        <tr key={cell.itemId}>
                          <td className="py-2 pr-3 font-medium text-slate-900">
                            {cell.topicName}
                          </td>
                          <td className="py-2 pr-3">
                            {DIFFICULTY_LABELS[cell.difficultyLevel]}
                          </td>
                          <td className="py-2 pr-3">
                            {formatQuestionTypeLabel(cell.questionType)}
                          </td>
                          <td className="py-2 pr-3 font-semibold">
                            {cell.required}
                          </td>
                          <td className="py-2 pr-3">{cell.availableApproved}</td>
                          <td className="py-2 pr-3">{cell.points}đ</td>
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
    </div>
  );
}

