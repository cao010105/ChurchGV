"use client";

import React, { useState } from "react";
import type {
  ClassRecord,
  LessonRecord,
  SubjectRecord,
} from "@/types/domain";
import type {
  StudyOutlineRecord,
  StudyOutlineWithQuestions,
} from "@/lib/services/outline-service";
import { getFixedSystemSubjects } from "@/lib/constants/subjects";
import { filterLessonsByClass } from "@/lib/curriculum-filters";
import { detectHiepThongLevelFromLessons } from "@/lib/constants/hiep-thong-curriculum";
import { getQuestionCategoryGroup } from "@/lib/question-groups";
import { DepartmentClassSelector } from "@/components/shared/department-class-selector";
import { LessonMultiSelector } from "@/components/shared/lesson-multi-selector";
import { useGlobalNotification } from "@/components/notifications/global-notification-provider";
import { GuidePanel } from "@/components/shared/guide-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  BookOpen,
  Download,
  Eye,
  Printer,
  Shuffle,
  Trash2,
  X,
} from "lucide-react";

interface OutlinesManagerProps {
  initialOutlines: StudyOutlineRecord[];
  classes: ClassRecord[];
  subjects: SubjectRecord[];
  lessons: LessonRecord[];
  canCreate: boolean;
  canDelete: boolean;
}

export function OutlinesManager({
  initialOutlines,
  classes,
  subjects,
  lessons,
  canCreate,
  canDelete,
}: OutlinesManagerProps) {
  const availableSubjects =
    subjects.length > 0 ? subjects : getFixedSystemSubjects();
  const [outlines, setOutlines] = useState(initialOutlines);
  const [title, setTitle] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState(
    availableSubjects[0]?.id ?? "sub_giao_ly"
  );
  const [lessonIds, setLessonIds] = useState<string[]>([]);
  const [mcqCount, setMcqCount] = useState("20");
  const [essayCount, setEssayCount] = useState("6");
  const [prayerCount, setPrayerCount] = useState("3");

  const [submitting, setSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [previewOutline, setPreviewOutline] =
    useState<StudyOutlineWithQuestions | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [showAnswersInPrint, setShowAnswersInPrint] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { notifySuccess, notifyError, confirm } = useGlobalNotification();

  const classAllLessons = filterLessonsByClass(lessons, classId);
  const detectedHiepThongLevel =
    departmentId && classId
      ? detectHiepThongLevelFromLessons(classAllLessons)
      : null;
  const classSubjectLessons =
    departmentId && classId
      ? filterLessonsByClass(lessons, classId, subjectId)
      : [];

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/outlines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          department_id: departmentId,
          class_id: classId,
          subject_id: subjectId,
          lesson_ids: lessonIds,
          mcq_count: Number(mcqCount) || 0,
          essay_count: Number(essayCount) || 0,
          prayer_count: Number(prayerCount) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error ?? "Không thể tạo Đề cương Ôn tập.";
        setError(msg);
        notifyError({ title: "Tạo Đề cương thất bại", message: msg });
        return;
      }
      const created: StudyOutlineWithQuestions = data.outline;
      setOutlines((prev) => [created, ...prev]);
      setPreviewOutline(created);
      setTitle("");
      notifySuccess({
        title: "Đã tạo Đề cương Ôn tập ngẫu nhiên!",
        message: `Đề cương "${created.title}" đã rút ${created.mcq_count} Trắc nghiệm, ${created.essay_count} Tự luận, ${created.prayer_count} Câu Kinh từ ${created.lesson_ids.length} bài học. Đã lưu vào hệ thống — sẵn sàng in A4 hoặc dùng để tạo đề thi.`,
      });
    } finally {
      setSubmitting(false);
    }
  }

  function buildOutlineDocHtml(
    outline: StudyOutlineWithQuestions,
    includeAnswers: boolean
  ) {
    const mcqs = outline.questions.filter(
      (q) => getQuestionCategoryGroup(q.question_type) === "MCQ"
    );
    const essays = outline.questions.filter(
      (q) => getQuestionCategoryGroup(q.question_type) === "ESSAY"
    );
    const prayers = outline.questions.filter(
      (q) => getQuestionCategoryGroup(q.question_type) === "PRAYER"
    );

    const mcqHtml = mcqs.length
      ? `<h3>I. PHẦN TRẮC NGHIỆM (${mcqs.length} câu)</h3>` +
        mcqs
          .map(
            (q, i) => `
          <div style="margin-bottom:8px;">
            <div style="font-size:13pt;"><strong>Câu ${i + 1}:</strong> ${q.stem_html}</div>
            <div style="font-size:12pt;padding-left:16px;">
              ${q.options
                .map(
                  (opt) =>
                    `<div${includeAnswers && opt.is_correct ? ' style="font-weight:bold;color:#065f46;"' : ""}><strong>${opt.option_key}.</strong> ${opt.content_html}</div>`
                )
                .join("")}
            </div>
          </div>`
          )
          .join("")
      : "";

    const essayHtml = essays.length
      ? `<h3>II. PHẦN TỰ LUẬN (${essays.length} câu)</h3>` +
        essays
          .map(
            (q, i) => `
          <div style="margin-bottom:10px;">
            <div style="font-size:13pt;"><strong>Câu ${i + 1}:</strong> ${q.stem_html}</div>
            ${
              includeAnswers && q.answer_key_text
                ? `<div style="font-size:12pt;color:#065f46;padding-left:12px;"><strong>Đáp án gợi ý:</strong> ${q.answer_key_text}</div>`
                : `<div style="font-size:12pt;color:#666;padding-left:12px;">.......................................................................................................................................<br/>.......................................................................................................................................</div>`
            }
          </div>`
          )
          .join("")
      : "";

    const prayerHtml = prayers.length
      ? `<h3>III. PHẦN CÂU KINH (${prayers.length} câu)</h3>` +
        prayers
          .map(
            (q, i) => `
          <div style="margin-bottom:10px;">
            <div style="font-size:13pt;"><strong>Câu ${i + 1}:</strong> ${q.stem_html}</div>
            ${
              includeAnswers && q.answer_key_text
                ? `<div style="font-size:12pt;color:#065f46;padding-left:12px;"><strong>Nội dung Kinh / Đáp án:</strong> ${q.answer_key_text}</div>`
                : `<div style="font-size:12pt;color:#666;padding-left:12px;">.......................................................................................................................................<br/>.......................................................................................................................................<br/>.......................................................................................................................................</div>`
            }
          </div>`
          )
          .join("")
      : "";

    return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>${outline.title}</title></head>
<body style="font-family:'Times New Roman',Times,serif;line-height:1.45;padding:20px;">
  <div style="text-align:center;border-bottom:2px solid #222;padding-bottom:10px;margin-bottom:14px;">
    <div style="font-weight:bold;text-transform:uppercase;">GIÁO XỨ GÒ VẤP — BAN GIÁO LÝ</div>
    <h2 style="margin:6px 0;text-transform:uppercase;">${outline.title}</h2>
    <div style="font-size:12pt;">Lớp: <strong>${outline.class_name}</strong> • Môn: <strong>${outline.subject_name}</strong> • Tổng số: <strong>${outline.questions.length} câu</strong></div>
  </div>
  ${mcqHtml}
  ${essayHtml}
  ${prayerHtml}
</body>
</html>`;
  }

  function downloadOutlineDoc(
    outline: StudyOutlineWithQuestions,
    includeAnswers: boolean
  ) {
    const html = buildOutlineDocHtml(outline, includeAnswers);
    const blob = new Blob(["\ufeff", html], {
      type: "application/msword;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${outline.title.replace(/[^\p{L}\p{N}_-]+/gu, "-")}.doc`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleDownloadFromList(id: string) {
    setLoadingPreview(true);
    try {
      const res = await fetch(`/api/outlines/${id}`);
      const data = await res.json();
      if (!res.ok) {
        notifyError({
          title: "Không tải được Đề cương",
          message: data.error ?? "Lỗi tải chi tiết đề cương.",
        });
        return;
      }
      downloadOutlineDoc(data.outline, false);
    } finally {
      setLoadingPreview(false);
    }
  }

  async function openPreview(id: string) {
    setLoadingPreview(true);
    try {
      const res = await fetch(`/api/outlines/${id}`);
      const data = await res.json();
      if (!res.ok) {
        notifyError({
          title: "Không tải được Đề cương",
          message: data.error ?? "Lỗi tải chi tiết đề cương.",
        });
        return;
      }
      setPreviewOutline(data.outline);
    } finally {
      setLoadingPreview(false);
    }
  }

  async function handleDelete(o: StudyOutlineRecord) {
    const ok = await confirm({
      title: "Xóa Đề cương Ôn tập?",
      message: `Bạn có chắc chắn muốn xóa đề cương "${o.title}"?`,
      confirmLabel: "Xóa",
      cancelLabel: "Hủy",
      variant: "destructive",
    });
    if (!ok) return;
    setDeletingId(o.id);
    try {
      const res = await fetch(`/api/outlines/${o.id}`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        notifyError({
          title: "Xóa Đề cương thất bại",
          message: data.error ?? "Không thể xóa đề cương.",
        });
        return;
      }
      setOutlines((prev) => prev.filter((item) => item.id !== o.id));
      if (previewOutline?.id === o.id) setPreviewOutline(null);
      notifySuccess({
        title: "Đã xóa Đề cương",
        message: `Đề cương "${o.title}" đã được xóa.`,
      });
    } finally {
      setDeletingId(null);
    }
  }

  const mcqItems =
    previewOutline?.questions.filter(
      (q) => getQuestionCategoryGroup(q.question_type) === "MCQ"
    ) ?? [];
  const essayItems =
    previewOutline?.questions.filter(
      (q) => getQuestionCategoryGroup(q.question_type) === "ESSAY"
    ) ?? [];
  const prayerItems =
    previewOutline?.questions.filter(
      (q) => getQuestionCategoryGroup(q.question_type) === "PRAYER"
    ) ?? [];

  return (
    <div className="space-y-6">
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden !important;
          }
          .outline-print-area,
          .outline-print-area * {
            visibility: visible !important;
          }
          .outline-print-area {
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            box-shadow: none !important;
            margin: 0 !important;
            padding: 12mm 14mm !important;
          }
          .no-print {
            display: none !important;
          }
          .outline-question-block {
            break-inside: avoid;
            page-break-inside: avoid;
          }
        }
      `}</style>

      <div className="no-print space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Đề cương Ôn tập (Ngẫu nhiên theo Bài học)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Chọn Ngành → Lớp → Bài học (ví dụ Bài 1 đến Bài 12) rồi rút ngẫu
            nhiên số câu Trắc nghiệm, Tự luận và Câu Kinh để in cho thiếu nhi
            ôn tập và dùng làm nguồn tạo đề thi.
          </p>
        </div>

        <GuidePanel {...PAGE_GUIDES.outlines} />

        {error && (
          <div className="whitespace-pre-line rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
            {error}
          </div>
        )}

        {canCreate && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Shuffle className="h-4 w-4 text-blue-700" />
                Tạo Đề cương Ôn tập ngẫu nhiên
              </CardTitle>
              <CardDescription>
                Ví dụ: chọn Bài 1 → Bài 12, rút 20 câu Trắc nghiệm + 6 câu Tự
                luận + 3 Câu Kinh để in cho các em học; khi tạo đề thi sẽ rút
                từ bộ câu hỏi của Đề cương này theo Ma trận.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreate} className="space-y-4">
                <div className="grid gap-3 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Tên Đề cương <span className="text-rose-600">*</span>
                    </label>
                    <Input
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="VD: Đề cương Ôn tập HK1 - Chiên Con 1"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Môn học <span className="text-rose-600">*</span>
                    </label>
                    <select
                      value={subjectId}
                      disabled={!departmentId || !classId}
                      onChange={(e) => {
                        setSubjectId(e.target.value);
                        setLessonIds([]);
                      }}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                    >
                      {availableSubjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <DepartmentClassSelector
                  departmentId={departmentId}
                  classId={classId}
                  onDepartmentChange={(nextDept) => {
                    setDepartmentId(nextDept);
                    setClassId("");
                    setLessonIds([]);
                  }}
                  onClassChange={(nextCls) => {
                    setClassId(nextCls);
                    setLessonIds([]);
                  }}
                  allClasses={classes}
                  required
                />

                {departmentId && classId && (
                  <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
                    {detectedHiepThongLevel ? (
                      <span>
                        Lớp đang học:{" "}
                        <strong>{detectedHiepThongLevel.name}</strong> (
                        {classAllLessons.length} bài học)
                      </span>
                    ) : (
                      <span className="text-amber-800">
                        Lớp này chưa gắn chương trình Giáo Lý Hiệp Thông.
                      </span>
                    )}
                  </div>
                )}

                <LessonMultiSelector
                  classId={departmentId && classId ? classId : ""}
                  lessons={classSubjectLessons}
                  selectedLessonIds={lessonIds}
                  onChange={setLessonIds}
                  label="Chọn các Bài học đưa vào Đề cương *"
                  emptyMessage="Lớp này chưa có bài học Hiệp Thông nào cho môn đã chọn."
                  required
                />

                <div className="grid gap-3 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Số câu Trắc nghiệm
                    </label>
                    <Input
                      type="number"
                      min={0}
                      max={200}
                      value={mcqCount}
                      onChange={(e) => setMcqCount(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Số câu Tự luận
                    </label>
                    <Input
                      type="number"
                      min={0}
                      max={100}
                      value={essayCount}
                      onChange={(e) => setEssayCount(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Số câu Câu Kinh
                    </label>
                    <Input
                      type="number"
                      min={0}
                      max={50}
                      value={prayerCount}
                      onChange={(e) => setPrayerCount(e.target.value)}
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={
                    submitting ||
                    !departmentId ||
                    !classId ||
                    lessonIds.length === 0
                  }
                >
                  <Shuffle className="h-4 w-4" />
                  {submitting
                    ? "Đang rút ngẫu nhiên..."
                    : "Tạo Đề cương ngẫu nhiên"}
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Saved Outlines List */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen className="h-4 w-4 text-blue-700" />
              Danh sách Đề cương đã tạo ({outlines.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {outlines.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                Chưa có Đề cương nào. Hãy chọn Ngành, Lớp và Bài học ở trên để
                tạo Đề cương ôn tập.
              </p>
            ) : (
              outlines.map((o) => (
                <div
                  key={o.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">
                        {o.title}
                      </span>
                      <Badge variant="navy">{o.class_name}</Badge>
                      <Badge variant="muted">{o.subject_name}</Badge>
                    </div>
                    <div className="text-xs text-slate-600">
                      <strong>{o.mcq_count}</strong> Trắc nghiệm •{" "}
                      <strong>{o.essay_count}</strong> Tự luận •{" "}
                      <strong>{o.prayer_count}</strong> Câu Kinh •{" "}
                      <span>{o.lesson_ids.length} bài học</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={loadingPreview}
                      onClick={() => openPreview(o.id)}
                    >
                      <Eye className="h-4 w-4" />
                      Xem &amp; In A4
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={loadingPreview}
                      onClick={() => handleDownloadFromList(o.id)}
                    >
                      <Download className="h-4 w-4" />
                      Tải file
                    </Button>
                    {canDelete && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-rose-200 text-rose-700 hover:bg-rose-50"
                        disabled={deletingId === o.id}
                        onClick={() => handleDelete(o)}
                      >
                        <Trash2 className="h-4 w-4" />
                        Xóa
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* A4 Print Preview Modal */}
      {previewOutline && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 print:static print:bg-white print:p-0">
          <div className="w-full max-w-[220mm] rounded-xl bg-white shadow-2xl print:max-w-none print:shadow-none">
            <div className="no-print sticky top-0 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3 rounded-t-xl">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Xem trước Đề cương khổ A4 — {previewOutline.title}
                </h3>
                <p className="text-xs text-slate-500">
                  {previewOutline.questions.length} câu hỏi • Font Times New
                  Roman
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={showAnswersInPrint}
                    onChange={(e) => setShowAnswersInPrint(e.target.checked)}
                  />
                  Hiện đáp án (bản Giáo lý viên)
                </label>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    downloadOutlineDoc(previewOutline, showAnswersInPrint)
                  }
                >
                  <Download className="h-4 w-4" />
                  Tải file (.doc)
                </Button>
                <Button size="sm" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" />
                  In Đề cương (A4)
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setPreviewOutline(null)}
                >
                  <X className="h-4 w-4" />
                  Đóng
                </Button>
              </div>
            </div>

            <div
              className="outline-print-area mx-auto bg-white p-8 text-slate-900"
              style={{
                fontFamily: '"Times New Roman", Times, serif',
                maxWidth: "210mm",
                lineHeight: 1.45,
              }}
            >
              <div className="mb-5 border-b-2 border-slate-800 pb-3 text-center">
                <div className="text-sm font-bold uppercase tracking-wide">
                  GIÁO XỨ GÒ VẤP — BAN GIÁO LÝ
                </div>
                <h2 className="mt-1 text-lg font-bold uppercase">
                  {previewOutline.title}
                </h2>
                <div className="mt-1 text-xs">
                  Lớp: <strong>{previewOutline.class_name}</strong> • Môn:{" "}
                  <strong>{previewOutline.subject_name}</strong> • Tổng số:{" "}
                  <strong>{previewOutline.questions.length} câu</strong>
                </div>
              </div>

              {mcqItems.length > 0 && (
                <div className="mb-5">
                  <h3 className="mb-2 text-sm font-bold uppercase">
                    I. PHẦN TRẮC NGHIỆM ({mcqItems.length} câu)
                  </h3>
                  <div className="space-y-2.5">
                    {mcqItems.map((q, idx) => (
                      <div key={q.id} className="outline-question-block">
                        <div style={{ fontSize: "13pt" }}>
                          <strong>Câu {idx + 1}:</strong> {q.stem_html}
                        </div>
                        {q.options.length > 0 && (
                          <div
                            className="mt-1 grid grid-cols-1 gap-x-4 gap-y-0.5 pl-4 sm:grid-cols-2"
                            style={{ fontSize: "12pt" }}
                          >
                            {q.options.map((opt) => (
                              <div
                                key={opt.option_key}
                                className={
                                  showAnswersInPrint && opt.is_correct
                                    ? "font-bold text-emerald-800"
                                    : ""
                                }
                              >
                                <strong>{opt.option_key}.</strong>{" "}
                                {opt.content_html}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {essayItems.length > 0 && (
                <div className="mb-5">
                  <h3 className="mb-2 text-sm font-bold uppercase">
                    II. PHẦN TỰ LUẬN ({essayItems.length} câu)
                  </h3>
                  <div className="space-y-3">
                    {essayItems.map((q, idx) => (
                      <div key={q.id} className="outline-question-block">
                        <div style={{ fontSize: "13pt" }}>
                          <strong>Câu {idx + 1}:</strong> {q.stem_html}
                        </div>
                        {showAnswersInPrint && q.answer_key_text ? (
                          <div
                            className="mt-1 rounded bg-emerald-50 px-2.5 py-1.5 text-emerald-900"
                            style={{ fontSize: "12pt" }}
                          >
                            <strong>Đáp án gợi ý:</strong> {q.answer_key_text}
                          </div>
                        ) : (
                          <div
                            className="mt-1 space-y-1.5 pl-2 text-slate-400"
                            style={{ fontSize: "12pt" }}
                          >
                            <div>.......................................................................................................................................</div>
                            <div>.......................................................................................................................................</div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {prayerItems.length > 0 && (
                <div className="mb-4">
                  <h3 className="mb-2 text-sm font-bold uppercase">
                    III. PHẦN CÂU KINH ({prayerItems.length} câu)
                  </h3>
                  <div className="space-y-3">
                    {prayerItems.map((q, idx) => (
                      <div key={q.id} className="outline-question-block">
                        <div style={{ fontSize: "13pt" }}>
                          <strong>Câu {idx + 1}:</strong> {q.stem_html}
                        </div>
                        {showAnswersInPrint && q.answer_key_text ? (
                          <div
                            className="mt-1 rounded bg-emerald-50 px-2.5 py-1.5 text-emerald-900"
                            style={{ fontSize: "12pt" }}
                          >
                            <strong>Nội dung Kinh / Đáp án:</strong>{" "}
                            {q.answer_key_text}
                          </div>
                        ) : (
                          <div
                            className="mt-1 space-y-1.5 pl-2 text-slate-400"
                            style={{ fontSize: "12pt" }}
                          >
                            <div>.......................................................................................................................................</div>
                            <div>.......................................................................................................................................</div>
                            <div>.......................................................................................................................................</div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

