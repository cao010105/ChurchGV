"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { ExamDetail } from "@/lib/services/exam-generator-service";
import type { FrozenQuestionSnapshot } from "@/types/domain";
import { validateExamVersion } from "@/lib/validators/exam-validator";
import { resolveExamHeaderConfig } from "@/modules/exams/domain/exam-header";
import {
  ExamA4Document,
  sortQuestionsBySection,
} from "@/components/exams/exam-a4-sheet";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useGlobalNotification } from "@/components/notifications/global-notification-provider";
import { buildExamExportNotification } from "@/components/notifications/notification-queue";
import { GuidePanel } from "@/components/shared/guide-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";
import {
  ArrowDown,
  ArrowUp,
  Bold,
  CheckCircle2,
  AlertTriangle,
  Download,
  Italic,
  Lock,
  Printer,
  Save,
  Trash2,
  Underline,
} from "lucide-react";

interface EditableQuestion {
  source_question_id: string;
  source_question_version_id: string;
  order_index: number;
  section_title: string;
  points: number;
  snapshot: FrozenQuestionSnapshot;
}

export function ExamEditorSplit({
  initialExam,
  canExport,
}: {
  initialExam: ExamDetail;
  canExport: boolean;
}) {
  const [exam, setExam] = useState(initialExam);
  const [activeVersionId, setActiveVersionId] = useState(
    initialExam.versions[0]?.id ?? ""
  );

  const activeVersion =
    exam.versions.find((v) => v.id === activeVersionId) ?? exam.versions[0];

  const [header, setHeader] = useState(() =>
    resolveExamHeaderConfig(exam, activeVersion)
  );
  const [questions, setQuestions] = useState<EditableQuestion[]>(() =>
    sortQuestionsBySection(
      activeVersion.questions.map((q) => ({
        source_question_id: q.source_question_id,
        source_question_version_id: q.source_question_version_id,
        order_index: q.order_index,
        section_title: q.section_title,
        points: q.points,
        snapshot: q.snapshot,
      }))
    )
  );
  const [exportType, setExportType] = useState("EXAM_ONLY");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const { notify, notifySuccess, notifyError, showLoading } =
    useGlobalNotification();
  const previewRef = useRef<HTMLDivElement | null>(null);
  const [estimatedPages, setEstimatedPages] = useState(1);

  // Measure live A4 preview height (1 A4 page = 297mm ≈ 1122.5px at 96dpi)
  useEffect(() => {
    const el = previewRef.current;
    if (!el) return;
    const A4_HEIGHT_PX = 1122.5;
    const measure = () => {
      const h = el.scrollHeight;
      setEstimatedPages(Math.max(1, Math.ceil(h / A4_HEIGHT_PX)));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [questions, header]);

  function switchVersion(versionId: string) {
    const next = exam.versions.find((v) => v.id === versionId);
    if (!next) return;
    setActiveVersionId(versionId);
    setHeader(resolveExamHeaderConfig(exam, next));
    setQuestions(
      sortQuestionsBySection(
        next.questions.map((q) => ({
          source_question_id: q.source_question_id,
          source_question_version_id: q.source_question_version_id,
          order_index: q.order_index,
          section_title: q.section_title,
          points: q.points,
          snapshot: q.snapshot,
        }))
      )
    );
  }

  // Live Exam Validator (Content + Format)
  const validation = useMemo(() => {
    const fakeVersion = {
      ...activeVersion,
      header_config_json: JSON.stringify(header),
    };
    const fakeQuestions = questions.map((q, idx) => ({
      id: `tmp_${idx}`,
      exam_version_id: activeVersion.id,
      source_question_id: q.source_question_id,
      source_question_version_id: q.source_question_version_id,
      order_index: idx + 1,
      section_title: q.section_title,
      points: q.points,
      question_snapshot_json: JSON.stringify(q.snapshot),
      created_at: "",
      snapshot: q.snapshot,
    }));
    return validateExamVersion(exam, fakeVersion, fakeQuestions);
  }, [exam, activeVersion, header, questions]);

  function moveQuestion(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= questions.length) return;
    setQuestions((prev) => {
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return next.map((q, i) => ({ ...q, order_index: i + 1 }));
    });
  }

  async function saveChanges(lockVersion = false) {
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const res = await fetch(`/api/exams/${exam.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          exam_version_id: activeVersion.id,
          header_config: header,
          questions: questions.map((q, idx) => ({ ...q, order_index: idx + 1 })),
          lock_version: lockVersion,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error ?? "Lưu thay đổi thất bại.";
        setError(msg);
        notifyError({ title: "Lưu đề thi thất bại", message: msg });
      } else {
        setExam(data.exam);
        const msg = lockVersion
          ? `Đã khóa Mã đề ${activeVersion.exam_code} thành công.`
          : `Đã lưu thay đổi Mã đề ${activeVersion.exam_code}.`;
        setSuccess(msg);
        notifySuccess({
          title: lockVersion
            ? "Đã khóa đề thi thành công!"
            : "Đã lưu thay đổi đề thi!",
          message: msg,
          details: [
            { label: "Đề thi", value: exam.title },
            { label: "Mã đề", value: activeVersion.exam_code },
            { label: "Số câu hỏi", value: `${questions.length} câu` },
          ],
          statusText: lockVersion
            ? "Mã đề đã được khóa cố định, sẵn sàng xuất Word/PDF và in ấn."
            : "Bản biên tập đã được lưu an toàn.",
        });
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleExport(format: "DOCX" | "PDF") {
    showLoading(
      `Đang tạo tệp ${format === "DOCX" ? "Word (.docx)" : "PDF (.pdf)"}...`,
      `Hệ thống đang xuất đề thi "${exam.title}" theo chuẩn khổ giấy A4.`
    );
    try {
      const url = `/api/exams/${exam.id}/export?format=${format.toLowerCase()}&type=${exportType}&versionId=${activeVersion.id}`;
      const res = await fetch(url);
      if (!res.ok) {
        const errData = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        notifyError({
          title: `Xuất ${format} thất bại`,
          message:
            errData.error ??
            `Không thể tạo tệp ${format} cho đề thi này. Vui lòng thử lại.`,
        });
        return;
      }
      const blob = await res.blob();
      const dlUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = dlUrl;
      a.download = `${exam.code}-${exportType.toLowerCase()}.${format.toLowerCase()}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(dlUrl);

      notify(
        buildExamExportNotification({
          examTitle: exam.title,
          format,
          questionCount: questions.length,
          variantCount:
            exportType === "MULTI_CODE_BUNDLE" ? exam.versions.length : 1,
        })
      );
    } catch {
      notifyError({
        title: `Xuất ${format} thất bại`,
        message: "Lỗi kết nối khi tải tệp đề thi. Vui lòng thử lại.",
      });
    }
  }

  return (
    <div className="space-y-4">
      <GuidePanel {...PAGE_GUIDES.examEditor} defaultCollapsed />
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-bold text-slate-900">
              Biên tập Đề thi: {exam.title}
            </h1>
            <Badge variant="navy">{exam.code}</Badge>
            {activeVersion.is_locked && <Badge variant="danger">ĐÃ KHÓA</Badge>}
          </div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {exam.versions.map((v) => (
              <Button
                key={v.id}
                size="sm"
                variant={v.id === activeVersion.id ? "default" : "outline"}
                onClick={() => switchVersion(v.id)}
              >
                Mã đề {v.exam_code}
              </Button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!activeVersion.is_locked && (
            <>
              <Button
                size="sm"
                variant="outline"
                disabled={saving}
                onClick={() => saveChanges(false)}
              >
                <Save className="h-3.5 w-3.5" />
                Lưu thay đổi
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={saving || !validation.valid}
                onClick={() => saveChanges(true)}
              >
                <Lock className="h-3.5 w-3.5" />
                Khóa đề
              </Button>
            </>
          )}

          {canExport && (
            <>
              <select
                value={exportType}
                onChange={(e) => setExportType(e.target.value)}
                className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs"
              >
                <option value="EXAM_ONLY">Đề thi</option>
                <option value="ANSWER_KEY">Đáp án</option>
                <option value="EXAM_WITH_ANSWERS">Đề kèm đáp án</option>
                <option value="GRADING_RUBRIC">Hướng dẫn chấm</option>
                <option value="MATRIX">Ma trận đề</option>
                <option value="OUTLINE">Đề cương ôn tập</option>
                <option value="MULTI_CODE_BUNDLE">Tất cả mã đề</option>
              </select>

              <Button
                type="button"
                size="sm"
                onClick={() => handleExport("DOCX")}
              >
                <Download className="h-3.5 w-3.5" />
                DOCX
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleExport("PDF")}
              >
                <Download className="h-3.5 w-3.5" />
                PDF
              </Button>
              <Link
                href={`/exams/${exam.id}/print?versionId=${activeVersion.id}`}
                target="_blank"
              >
                <Button size="sm" variant="outline">
                  <Printer className="h-3.5 w-3.5" />
                  In A4
                </Button>
              </Link>
            </>
          )}
        </div>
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

      {/* 2-Column Split View */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* LEFT COLUMN: Editor + Exam Validator */}
        <div className="space-y-4 lg:col-span-5">
          {/* Exam Validator Box */}
          <div
            className={`rounded-xl border p-4 text-xs ${
              validation.valid
                ? "border-emerald-200 bg-emerald-50/70"
                : "border-rose-200 bg-rose-50/70"
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-semibold text-slate-900">
                {validation.valid ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-rose-700" />
                )}
                Kiểm tra nội dung &amp; định dạng A4
              </span>
              <span className="font-semibold">
                {validation.calculatedPoints} / {validation.targetPoints}đ
              </span>
            </div>
            {validation.issues.length === 0 ? (
              <p className="mt-1.5 text-emerald-800">
                Đạt 100% quy tắc kiểm tra nội dung và định dạng A4.
              </p>
            ) : (
              <ul className="mt-2 space-y-1">
                {validation.issues.map((iss, idx) => (
                  <li
                    key={idx}
                    className={
                      iss.severity === "ERROR"
                        ? "font-medium text-rose-800"
                        : "text-amber-800"
                    }
                  >
                    [{iss.severity}] {iss.message}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Header Editor */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Tiêu đề &amp; Khung thông tin Church
            </h2>
            <Input
              value={header.diocese_name}
              onChange={(e) =>
                setHeader((h) => ({ ...h, diocese_name: e.target.value }))
              }
              placeholder="Tổng Giáo Phận (VD: Tổng Giáo Phận Sài Gòn)"
              disabled={activeVersion.is_locked}
            />
            <Input
              value={header.church_name}
              onChange={(e) =>
                setHeader((h) => ({ ...h, church_name: e.target.value }))
              }
              placeholder="Giáo Xứ (VD: Giáo Xứ Gò Vấp)"
              disabled={activeVersion.is_locked}
            />
            <Input
              value={header.exam_date_label}
              onChange={(e) =>
                setHeader((h) => ({ ...h, exam_date_label: e.target.value }))
              }
              placeholder="Ngày thi (VD: Chúa Nhật, .... /..... /2026)"
              disabled={activeVersion.is_locked}
            />
            <Input
              value={header.exam_title}
              onChange={(e) =>
                setHeader((h) => ({ ...h, exam_title: e.target.value }))
              }
              placeholder="Tiêu đề kỳ thi (VD: THI HỌC KỲ II)"
              disabled={activeVersion.is_locked}
            />
            <Input
              value={header.instructions}
              onChange={(e) =>
                setHeader((h) => ({ ...h, instructions: e.target.value }))
              }
              placeholder="Ghi chú hướng dẫn (để trống nếu không cần)"
              disabled={activeVersion.is_locked}
            />
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={header.show_student_box}
                disabled={activeVersion.is_locked}
                onChange={(e) =>
                  setHeader((h) => ({
                    ...h,
                    show_student_box: e.target.checked,
                  }))
                }
              />
              Hiển thị khung thông tin Church &amp; Ô ĐIỂM
            </label>
          </div>

          {/* Font Size & Formatting Toolbar (B / I / U) */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-slate-900">
              Định dạng chữ đề thi (Cỡ chữ, In đậm, In nghiêng, Gạch chân)
            </h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                <div className="text-xs font-medium text-slate-700">
                  Câu hỏi ({header.stem_font_size ?? 13} pt)
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={activeVersion.is_locked}
                    onClick={() =>
                      setHeader((h) => ({
                        ...h,
                        stem_font_size: Math.max(10, (h.stem_font_size ?? 13) - 1),
                      }))
                    }
                    className="h-8 w-8 rounded border border-slate-300 bg-white text-xs font-bold hover:bg-slate-100 disabled:opacity-40"
                    title="Giảm cỡ chữ câu hỏi"
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    disabled={activeVersion.is_locked}
                    onClick={() =>
                      setHeader((h) => ({
                        ...h,
                        stem_font_size: Math.min(18, (h.stem_font_size ?? 13) + 1),
                      }))
                    }
                    className="h-8 w-8 rounded border border-slate-300 bg-white text-xs font-bold hover:bg-slate-100 disabled:opacity-40"
                    title="Tăng cỡ chữ câu hỏi"
                  >
                    A+
                  </button>
                  <button
                    type="button"
                    disabled={activeVersion.is_locked}
                    onClick={() =>
                      setHeader((h) => ({
                        ...h,
                        stem_bold: !(h.stem_bold ?? true),
                      }))
                    }
                    className={`flex h-8 w-8 items-center justify-center rounded border text-xs disabled:opacity-40 ${
                      (header.stem_bold ?? true)
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                    title="In đậm câu hỏi"
                  >
                    <Bold className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={activeVersion.is_locked}
                    onClick={() =>
                      setHeader((h) => ({
                        ...h,
                        stem_italic: !(h.stem_italic ?? false),
                      }))
                    }
                    className={`flex h-8 w-8 items-center justify-center rounded border text-xs disabled:opacity-40 ${
                      header.stem_italic
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                    title="In nghiêng câu hỏi"
                  >
                    <Italic className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={activeVersion.is_locked}
                    onClick={() =>
                      setHeader((h) => ({
                        ...h,
                        stem_underline: !(h.stem_underline ?? false),
                      }))
                    }
                    className={`flex h-8 w-8 items-center justify-center rounded border text-xs disabled:opacity-40 ${
                      header.stem_underline
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                    title="Gạch chân câu hỏi"
                  >
                    <Underline className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                <div className="text-xs font-medium text-slate-700">
                  Đáp án A/B/C/D ({header.option_font_size ?? 12} pt)
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={activeVersion.is_locked}
                    onClick={() =>
                      setHeader((h) => ({
                        ...h,
                        option_font_size: Math.max(9, (h.option_font_size ?? 12) - 1),
                      }))
                    }
                    className="h-8 w-8 rounded border border-slate-300 bg-white text-xs font-bold hover:bg-slate-100 disabled:opacity-40"
                    title="Giảm cỡ chữ đáp án"
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    disabled={activeVersion.is_locked}
                    onClick={() =>
                      setHeader((h) => ({
                        ...h,
                        option_font_size: Math.min(16, (h.option_font_size ?? 12) + 1),
                      }))
                    }
                    className="h-8 w-8 rounded border border-slate-300 bg-white text-xs font-bold hover:bg-slate-100 disabled:opacity-40"
                    title="Tăng cỡ chữ đáp án"
                  >
                    A+
                  </button>
                  <button
                    type="button"
                    disabled={activeVersion.is_locked}
                    onClick={() =>
                      setHeader((h) => ({
                        ...h,
                        option_bold: !(h.option_bold ?? false),
                      }))
                    }
                    className={`flex h-8 w-8 items-center justify-center rounded border text-xs disabled:opacity-40 ${
                      header.option_bold
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                    title="In đậm đáp án"
                  >
                    <Bold className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={activeVersion.is_locked}
                    onClick={() =>
                      setHeader((h) => ({
                        ...h,
                        option_italic: !(h.option_italic ?? false),
                      }))
                    }
                    className={`flex h-8 w-8 items-center justify-center rounded border text-xs disabled:opacity-40 ${
                      header.option_italic
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                    title="In nghiêng đáp án"
                  >
                    <Italic className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={activeVersion.is_locked}
                    onClick={() =>
                      setHeader((h) => ({
                        ...h,
                        option_underline: !(h.option_underline ?? false),
                      }))
                    }
                    className={`flex h-8 w-8 items-center justify-center rounded border text-xs disabled:opacity-40 ${
                      header.option_underline
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                    }`}
                    title="Gạch chân đáp án"
                  >
                    <Underline className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Questions List Editor */}
          <div className="space-y-3">
            {questions.map((q, idx) => (
              <div
                key={`${q.source_question_id}_${idx}`}
                className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#1e3a5f]">
                    Câu {idx + 1}
                  </span>
                  <div className="flex items-center gap-1">
                    <Input
                      type="number"
                      step="0.25"
                      min="0.25"
                      value={q.points}
                      disabled={activeVersion.is_locked}
                      onChange={(e) =>
                        setQuestions((prev) =>
                          prev.map((x, i) =>
                            i === idx
                              ? { ...x, points: Number(e.target.value) }
                              : x
                          )
                        )
                      }
                      className="h-7 w-16 text-xs"
                    />
                    <span className="text-xs text-slate-500">đ</span>
                    {!activeVersion.is_locked && (
                      <>
                        <button
                          type="button"
                          onClick={() => moveQuestion(idx, -1)}
                          className="rounded p-1 text-slate-500 hover:bg-slate-100"
                          title="Lên"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveQuestion(idx, 1)}
                          className="rounded p-1 text-slate-500 hover:bg-slate-100"
                          title="Xuống"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setQuestions((prev) =>
                              prev
                                .filter((_, i) => i !== idx)
                                .map((x, i) => ({ ...x, order_index: i + 1 }))
                            )
                          }
                          className="rounded p-1 text-slate-400 hover:text-rose-600"
                          title="Xóa khỏi đề"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                <textarea
                  rows={2}
                  disabled={activeVersion.is_locked}
                  value={q.snapshot.stem_html}
                  onChange={(e) =>
                    setQuestions((prev) =>
                      prev.map((x, i) =>
                        i === idx
                          ? {
                              ...x,
                              snapshot: {
                                ...x.snapshot,
                                stem_html: e.target.value,
                              },
                            }
                          : x
                      )
                    )
                  }
                  className="w-full rounded-lg border border-slate-200 p-2 text-xs"
                />
              </div>
            ))}
          </div>
        </div>

        {/* RIGHT COLUMN: Live A4 Print Preview */}
        <div className="lg:col-span-7">
          <div className="sticky top-20 rounded-xl border border-slate-300 bg-slate-200/70 p-4">
            <div ref={previewRef} className="max-h-[82vh] overflow-y-auto rounded-lg pb-2">
              <ExamA4Document
                header={header}
                questions={questions}
                totalPoints={validation.calculatedPoints}
                variantCount={exam.versions.length}
                mode="preview"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

