"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import type {
  ClassRecord,
  ExamType,
  LessonRecord,
  SubjectRecord,
  TopicRecord,
} from "@/types/domain";
import type { BlueprintWithDetails } from "@/lib/services/blueprint-service";
import type { StudyOutlineRecord } from "@/lib/services/outline-service";
import type { QuestionListItem } from "@/lib/services/question-service";
import { getFixedSystemSubjects } from "@/lib/constants/subjects";
import { filterLessonsByClass } from "@/lib/curriculum-filters";
import { detectHiepThongLevelFromLessons } from "@/lib/constants/hiep-thong-curriculum";
import { LessonMultiSelector } from "@/components/shared/lesson-multi-selector";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { GuidePanel } from "@/components/shared/guide-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";
import { DepartmentClassSelector } from "@/components/shared/department-class-selector";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  FilePlus2,
  ShieldCheck,
} from "lucide-react";

const WIZARD_STEPS = [
  { id: 1, title: "Ngành, Lớp & Môn" },
  { id: 2, title: "Chọn Đề cương / Bài" },
  { id: 3, title: "Thiết lập đề" },
  { id: 4, title: "Xem trước & Tạo" },
] as const;

interface ExamCreatorWizardProps {
  classes: ClassRecord[];
  subjects: SubjectRecord[];
  lessons?: LessonRecord[];
  topics?: TopicRecord[];
  blueprints: BlueprintWithDetails[];
  outlines?: StudyOutlineRecord[];
  approvedQuestions: QuestionListItem[];
}

export function ExamCreatorWizard({
  classes,
  subjects,
  lessons = [],
  blueprints,
  outlines = [],
  approvedQuestions,
}: ExamCreatorWizardProps) {
  const router = useRouter();
  const availableSubjects =
    subjects.length > 0 ? subjects : getFixedSystemSubjects();
  const [step, setStep] = useState<number>(1);
  const [title, setTitle] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState(
    availableSubjects[0]?.id ?? "sub_giao_ly"
  );
  const [sourceMode, setSourceMode] = useState<"OUTLINE" | "LESSONS">("OUTLINE");
  const [outlineId, setOutlineId] = useState("");
  const [selectedLessonIds, setSelectedLessonIds] = useState<string[]>([]);
  const [mcqCount, setMcqCount] = useState("10");
  const [essayCount, setEssayCount] = useState("3");
  const [prayerCount, setPrayerCount] = useState("1");
  const [questionCount, setQuestionCount] = useState("10");
  const [examType, setExamType] = useState<ExamType>("MIDTERM");
  const [examDate, setExamDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [durationMinutes, setDurationMinutes] = useState("45");
  const [totalPoints, setTotalPoints] = useState("10");
  const [blueprintId, setBlueprintId] = useState("");
  const [variantCount, setVariantCount] = useState("2");
  const [shuffleQuestions, setShuffleQuestions] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(true);
  const [avoidReuse, setAvoidReuse] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedClass = classes.find((c) => c.id === classId);
  const selectedSubject = availableSubjects.find((s) => s.id === subjectId);
  const selectedBlueprint = blueprints.find((b) => b.id === blueprintId);
  const classAllLessons = filterLessonsByClass(lessons, classId);
  const detectedHiepThongLevel =
    departmentId && classId
      ? detectHiepThongLevelFromLessons(classAllLessons)
      : null;
  const classSubjectLessons =
    departmentId && classId
      ? filterLessonsByClass(lessons, classId, subjectId)
      : [];

  // STRICT: Only outlines & blueprints of the exact selected Ngành + Lớp + Môn học!
  const matchingOutlines =
    departmentId && classId
      ? outlines.filter(
          (o) =>
            (!o.department_id || o.department_id === departmentId) &&
            o.class_id === classId &&
            o.subject_id === subjectId
        )
      : [];
  const selectedOutline = matchingOutlines.find((o) => o.id === outlineId);

  const matchingBlueprints =
    departmentId && classId
      ? blueprints.filter(
          (b) => b.class_id === classId && b.subject_id === subjectId
        )
      : [];

  // STRICT: Only APPROVED questions matching Class + Subject + Outline (or selected Lessons)!
  const outlineQuestionSet = new Set(selectedOutline?.question_ids ?? []);
  const selectedLessonSet = new Set(selectedLessonIds);
  const matchingApproved = approvedQuestions.filter((q) => {
    if (q.status !== "APPROVED") return false;
    if (!departmentId || !classId) return false;
    if (q.class_id !== classId) return false;
    if (q.subject_id !== subjectId) return false;
    if (sourceMode === "OUTLINE") {
      return Boolean(outlineId) && outlineQuestionSet.has(q.id);
    }
    if (selectedLessonSet.size === 0) return false;
    return (q.lesson_ids ?? []).some((lid) => selectedLessonSet.has(lid));
  });

  function nextStep() {
    setError(null);
    if (step === 1) {
      if (title.trim().length < 3) {
        setError("Vui lòng nhập tên đề thi tối thiểu 3 ký tự.");
        return;
      }
      if (!departmentId) {
        setError("Vui lòng chọn Ngành trước khi tiếp tục.");
        return;
      }
      if (!classId) {
        setError("Vui lòng chọn Lớp học thuộc Ngành đã chọn.");
        return;
      }
      if (!subjectId) {
        setError("Vui lòng chọn Môn học (Giáo lý hoặc Kinh Thánh).");
        return;
      }
    }
    if (step === 2) {
      if (sourceMode === "OUTLINE") {
        if (!outlineId) {
          setError("Vui lòng chọn một Đề cương Ôn tập của lớp này (hoặc chuyển sang Chọn trực tiếp theo Bài học).");
          return;
        }
        if (!blueprintId) {
          const mcq = Number(mcqCount) || 0;
          const essay = Number(essayCount) || 0;
          const prayer = Number(prayerCount) || 0;
          if (mcq + essay + prayer <= 0) {
            setError("Tổng số câu cần rút ngẫu nhiên từ Đề cương phải lớn hơn 0.");
            return;
          }
          if (selectedOutline) {
            if (mcq > selectedOutline.mcq_count) {
              setError(`Đề cương "${selectedOutline.title}" chỉ có ${selectedOutline.mcq_count} câu Trắc nghiệm (bạn đang yêu cầu ${mcq} câu).`);
              return;
            }
            if (essay > selectedOutline.essay_count) {
              setError(`Đề cương "${selectedOutline.title}" chỉ có ${selectedOutline.essay_count} câu Tự luận (bạn đang yêu cầu ${essay} câu).`);
              return;
            }
            if (prayer > selectedOutline.prayer_count) {
              setError(`Đề cương "${selectedOutline.title}" chỉ có ${selectedOutline.prayer_count} Câu Kinh (bạn đang yêu cầu ${prayer} câu).`);
              return;
            }
          }
        }
      } else {
        if (selectedLessonIds.length === 0) {
          setError("Vui lòng chọn ít nhất một Bài học thuộc lớp đã chọn.");
          return;
        }
        const need = Number(questionCount) || 0;
        if (need <= 0) {
          setError("Vui lòng nhập số lượng câu hỏi muốn lấy ngẫu nhiên (> 0).");
          return;
        }
        if (matchingApproved.length < need) {
          setError(
            `Không đủ câu hỏi đã duyệt trong các bài học đã chọn (cần ${need} câu, hiện có ${matchingApproved.length} câu).`
          );
          return;
        }
      }
    }
    setStep((s) => Math.min(4, s + 1));
  }

  async function handleGenerate() {
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          department_id: departmentId,
          class_id: classId,
          subject_id: subjectId,
          outline_id: sourceMode === "OUTLINE" ? outlineId : "",
          random_counts:
            sourceMode === "OUTLINE" && !blueprintId
              ? {
                  mcq: Number(mcqCount) || 0,
                  essay: Number(essayCount) || 0,
                  prayer: Number(prayerCount) || 0,
                }
              : undefined,
          selected_lesson_ids: sourceMode === "LESSONS" ? selectedLessonIds : [],
          require_lessons: sourceMode === "LESSONS",
          selected_topic_ids: [],
          require_topics: false,
          question_count: Number(questionCount) || 10,
          exam_type: examType,
          exam_date: examDate,
          duration_minutes: Number(durationMinutes),
          total_points: Number(totalPoints),
          selection_mode: "AUTO",
          blueprint_id: sourceMode === "OUTLINE" ? blueprintId : "",
          selected_question_ids: [],
          variant_count: Number(variantCount),
          shuffle_questions: shuffleQuestions,
          shuffle_options: shuffleOptions,
          avoid_recent_reuse: avoidReuse,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.details?.[0]?.message ?? data.error ?? "Tạo đề thất bại.");
      } else {
        router.push(`/exams/${data.exam.id}/editor`);
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tạo Đề thi mới"
        description="Quy trình 4 bước từ Ngân hàng Câu hỏi Chính thức → Tạo nhiều mã đề độc lập và bảng đáp án."
      />

      <GuidePanel {...PAGE_GUIDES.examsCreate} />

      {/* Step Indicator */}
      <ol className="grid gap-2 sm:grid-cols-4">
        {WIZARD_STEPS.map((s) => {
          const done = step > s.id;
          const active = step === s.id;
          return (
            <li
              key={s.id}
              onClick={() => s.id < step && setStep(s.id)}
              className={`flex items-center gap-2.5 rounded-[var(--radius-md)] border px-3.5 py-2.5 text-xs font-medium transition-colors ${
                active
                  ? "border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]"
                  : done
                    ? "cursor-pointer border-[var(--color-success)]/30 bg-[var(--color-success-soft)] text-[var(--color-success)]"
                    : "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)]"
              }`}
            >
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  active
                    ? "bg-[var(--color-primary)] text-white"
                    : done
                      ? "bg-[var(--color-success)] text-white"
                      : "bg-[var(--color-surface-subtle)] text-[var(--color-text-secondary)]"
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : s.id}
              </span>
              <span className="truncate">{s.title}</span>
            </li>
          );
        })}
      </ol>

      {error && (
        <div
          role="alert"
          className="whitespace-pre-line rounded-[var(--radius-md)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-soft)] p-4 text-sm text-[var(--color-danger)]"
        >
          {error}
        </div>
      )}

      {/* Main Wizard + Right Summary */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <Card>
            {step === 1 && (
              <>
                <CardHeader>
                  <CardTitle>Bước 1: Thông tin chung đề thi</CardTitle>
                  <CardDescription>
                    Chọn Ngành/Lớp, Môn học và loại bài kiểm tra.
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="mb-1.5 block text-xs font-medium text-[var(--color-text-primary)]">
                      Tên đề thi *
                    </label>
                    <Input
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="VD: Kiểm tra Giữa Học kỳ 1 – Lớp Thêm sức 1"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <DepartmentClassSelector
                      departmentId={departmentId}
                      classId={classId}
                      onDepartmentChange={(dept) => {
                        setDepartmentId(dept);
                        setClassId("");
                        setOutlineId("");
                        setSelectedLessonIds([]);
                        setBlueprintId("");
                      }}
                      onClassChange={(cls) => {
                        setClassId(cls);
                        setOutlineId("");
                        setSelectedLessonIds([]);
                        setBlueprintId("");
                      }}
                      allClasses={classes}
                      required
                    />
                  </div>
                  {departmentId && classId && (
                    <div className="sm:col-span-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-900">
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
                  <div>
                    <label className="mb-1.5 block text-xs font-medium">
                      Môn học
                    </label>
                    <select
                      value={subjectId}
                      disabled={!departmentId || !classId}
                      onChange={(e) => {
                        setSubjectId(e.target.value);
                        setOutlineId("");
                        setSelectedLessonIds([]);
                        setBlueprintId("");
                      }}
                      className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                    >
                      {availableSubjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium">
                      Loại kiểm tra
                    </label>
                    <select
                      value={examType}
                      onChange={(e) => setExamType(e.target.value as ExamType)}
                      className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
                    >
                      <option value="QUIZ_15">Kiểm tra 15 phút</option>
                      <option value="MIDTERM">Kiểm tra giữa kỳ</option>
                      <option value="FINAL">Kiểm tra cuối kỳ</option>
                      <option value="CUSTOM">Đề tùy chỉnh</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium">
                      Ngày kiểm tra
                    </label>
                    <Input
                      type="date"
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                    />
                  </div>
                </CardContent>
              </>
            )}

            {step === 2 && (
              <>
                <CardHeader>
                  <CardTitle>Bước 2: Chọn Nguồn câu hỏi (Đề cương hoặc Bài học) *</CardTitle>
                  <CardDescription>
                    Chọn Đề cương Ôn tập đã tạo (ví dụ: 20 Trắc nghiệm, 6 Tự luận,
                    3 Câu Kinh) để khi sang bước chọn Ma trận, hệ thống rút ngẫu
                    nhiên từ chính Đề cương này xuống đúng cấu trúc Ma trận.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSourceMode("OUTLINE");
                      }}
                      className={`rounded-lg border p-3 text-left text-xs transition-colors ${
                        sourceMode === "OUTLINE"
                          ? "border-blue-600 bg-blue-50 text-blue-950"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="font-semibold">
                        1. Rút từ Đề cương Ôn tập (Khuyên dùng)
                      </div>
                      <div className="mt-0.5 text-slate-600">
                        Chỉ hiển thị Đề cương của đúng {selectedClass?.name} và random câu hỏi từ trong Đề cương đó.
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSourceMode("LESSONS");
                        setBlueprintId("");
                      }}
                      className={`rounded-lg border p-3 text-left text-xs transition-colors ${
                        sourceMode === "LESSONS"
                          ? "border-blue-600 bg-blue-50 text-blue-950"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="font-semibold">
                        2. Chọn trực tiếp theo Bài học
                      </div>
                      <div className="mt-0.5 text-slate-600">
                        Chọn các bài học Hiệp Thông của đúng lớp này để rút đề trực tiếp.
                      </div>
                    </button>
                  </div>

                  {sourceMode === "OUTLINE" ? (
                    matchingOutlines.length === 0 ? (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-800">
                        Lớp <strong>{selectedClass?.name}</strong> – Môn{" "}
                        <strong>{selectedSubject?.name}</strong> chưa có Đề
                        cương Ôn tập nào. Hãy vào mục{" "}
                        <a href="/outlines" className="font-semibold underline">
                          Đề cương
                        </a>{" "}
                        để tạo Đề cương ngẫu nhiên cho lớp này trước, hoặc chuyển sang tab
                        &ldquo;Chọn trực tiếp theo Bài học&rdquo;.
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="space-y-2">
                          {matchingOutlines.map((o) => {
                            const checked = outlineId === o.id;
                            return (
                              <label
                                key={o.id}
                                className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
                                  checked
                                    ? "border-blue-600 bg-blue-50/70"
                                    : "border-slate-200 hover:bg-slate-50"
                                }`}
                              >
                                <div className="flex items-center gap-3">
                                  <input
                                    type="radio"
                                    name="outline_id"
                                    checked={checked}
                                    onChange={() => {
                                      setOutlineId(o.id);
                                    }}
                                    className="h-4 w-4 accent-blue-700"
                                  />
                                  <div>
                                    <div className="font-semibold text-slate-900">
                                      {o.title}
                                    </div>
                                    <div className="mt-0.5 text-slate-600">
                                      {o.mcq_count} Trắc nghiệm • {o.essay_count}{" "}
                                      Tự luận • {o.prayer_count} Câu Kinh (
                                      {o.lesson_ids.length} bài học)
                                    </div>
                                  </div>
                                </div>
                                <Badge variant="navy">
                                  {o.question_ids.length} câu
                                </Badge>
                              </label>
                            );
                          })}
                        </div>

                        {selectedOutline && (
                          <div className="space-y-3 rounded-xl border border-blue-200 bg-blue-50/50 p-3.5">
                            <div className="text-xs font-semibold text-blue-900">
                              Cấu hình rút ngẫu nhiên từ Đề cương &ldquo;{selectedOutline.title}&rdquo;
                            </div>
                            {matchingBlueprints.length > 0 && (
                              <div>
                                <label className="mb-1 block text-[11px] font-medium text-slate-700">
                                  Chọn nhanh theo Ma trận của lớp {selectedClass?.name} (tùy chọn)
                                </label>
                                <select
                                  value={blueprintId}
                                  onChange={(e) => {
                                    setBlueprintId(e.target.value);
                                    const bp = matchingBlueprints.find(
                                      (b) => b.id === e.target.value
                                    );
                                    if (bp) {
                                      setTotalPoints(String(bp.total_points));
                                      setDurationMinutes(String(bp.duration_minutes));
                                    }
                                  }}
                                  className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
                                >
                                  <option value="">-- Tự nhập số câu rút ngẫu nhiên bên dưới --</option>
                                  {matchingBlueprints.map((bp) => (
                                    <option key={bp.id} value={bp.id}>
                                      {bp.title} — {bp.validation.totalQuestions} câu / {bp.total_points}đ
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}

                            {!blueprintId && (
                              <div className="grid gap-3 sm:grid-cols-3">
                                <div>
                                  <label className="mb-1 block text-[11px] font-medium text-slate-700">
                                    Số câu Trắc nghiệm (tối đa {selectedOutline.mcq_count})
                                  </label>
                                  <Input
                                    type="number"
                                    min={0}
                                    max={selectedOutline.mcq_count}
                                    value={mcqCount}
                                    onChange={(e) => setMcqCount(e.target.value)}
                                    className="h-9 text-xs"
                                  />
                                </div>
                                <div>
                                  <label className="mb-1 block text-[11px] font-medium text-slate-700">
                                    Số câu Tự luận (tối đa {selectedOutline.essay_count})
                                  </label>
                                  <Input
                                    type="number"
                                    min={0}
                                    max={selectedOutline.essay_count}
                                    value={essayCount}
                                    onChange={(e) => setEssayCount(e.target.value)}
                                    className="h-9 text-xs"
                                  />
                                </div>
                                <div>
                                  <label className="mb-1 block text-[11px] font-medium text-slate-700">
                                    Số câu Câu Kinh (tối đa {selectedOutline.prayer_count})
                                  </label>
                                  <Input
                                    type="number"
                                    min={0}
                                    max={selectedOutline.prayer_count}
                                    value={prayerCount}
                                    onChange={(e) => setPrayerCount(e.target.value)}
                                    className="h-9 text-xs"
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  ) : (
                    <div className="space-y-3">
                      <LessonMultiSelector
                        classId={departmentId && classId ? classId : ""}
                        lessons={classSubjectLessons}
                        selectedLessonIds={selectedLessonIds}
                        onChange={(nextIds) => {
                          setSelectedLessonIds(nextIds);
                        }}
                        label="Chọn Bài học Hiệp Thông của lớp *"
                        required
                      />
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">
                          Số câu hỏi rút ngẫu nhiên *
                        </label>
                        <Input
                          type="number"
                          min={1}
                          max={200}
                          value={questionCount}
                          onChange={(e) => setQuestionCount(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  <div className="rounded-[var(--radius-md)] border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-900">
                    Số câu hỏi đã phê duyệt khả dụng từ nguồn đã chọn:{" "}
                    <strong className="text-sm">{matchingApproved.length} câu</strong>
                  </div>
                </CardContent>
              </>
            )}

            {step === 3 && (
              <>
                <CardHeader>
                  <CardTitle>Bước 3: Cấu hình điểm, thời gian &amp; trộn mã đề</CardTitle>
                  <CardDescription>
                    Thiết lập nhiều mã đề (001, 002, 003...) với đáp án tự khớp
                    độc lập.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium">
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
                      <label className="mb-1.5 block text-xs font-medium">
                        Tổng điểm
                      </label>
                      <Input
                        type="number"
                        step="0.5"
                        value={totalPoints}
                        onChange={(e) => setTotalPoints(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs font-medium">
                        Số mã đề (1–10)
                      </label>
                      <Input
                        type="number"
                        min={1}
                        max={10}
                        value={variantCount}
                        onChange={(e) => setVariantCount(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-2.5 rounded-[var(--radius-md)] bg-[var(--color-surface-subtle)] p-4 text-xs">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={shuffleQuestions}
                        onChange={(e) => setShuffleQuestions(e.target.checked)}
                      />
                      Đảo thứ tự câu hỏi giữa các mã đề (001, 002, 003...)
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={shuffleOptions}
                        onChange={(e) => setShuffleOptions(e.target.checked)}
                      />
                      Đảo thứ tự phương án trắc nghiệm (tự cập nhật đáp án đúng)
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={avoidReuse}
                        onChange={(e) => setAvoidReuse(e.target.checked)}
                      />
                      Ưu tiên câu hỏi ít sử dụng (tránh trùng đề cũ)
                    </label>
                  </div>
                </CardContent>
              </>
            )}

            {step === 4 && (
              <>
                <CardHeader>
                  <CardTitle>Bước 4: Xác nhận &amp; Tạo Đề thi</CardTitle>
                  <CardDescription>
                    Kiểm tra lại thông tin trước khi hệ thống rút ngẫu nhiên câu hỏi
                    và mở trình biên tập 2 cột.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 text-sm">
                  <div className="rounded-[var(--radius-md)] border border-[var(--color-success)]/30 bg-[var(--color-success-soft)] p-4 text-xs text-[var(--color-success)]">
                    <div className="flex items-start gap-2">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>
                        Hệ thống chỉ lấy câu hỏi đã phê duyệt thuộc đúng{" "}
                        <strong>{selectedClass?.name}</strong>, rút ngẫu nhiên{" "}
                        {sourceMode === "OUTLINE" && !blueprintId
                          ? `${mcqCount} Trắc nghiệm, ${essayCount} Tự luận, ${prayerCount} Câu Kinh từ Đề cương "${selectedOutline?.title ?? ""}"`
                          : blueprintId && selectedBlueprint
                            ? `theo Ma trận "${selectedBlueprint.title}"`
                            : `${questionCount} câu từ ${selectedLessonIds.length} bài học`}{" "}
                        và tạo {variantCount} mã đề độc lập với bảng đáp án khớp 100%.
                      </span>
                    </div>
                  </div>
                </CardContent>
              </>
            )}

            {/* Wizard Footer Navigation */}
            <div className="flex items-center justify-between border-t border-[var(--color-border)] px-5 py-4">
              <Button
                type="button"
                variant="outline"
                disabled={step === 1}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
              >
                <ArrowLeft className="h-4 w-4" />
                Quay lại
              </Button>

              {step < 4 ? (
                <Button type="button" onClick={nextStep}>
                  Tiếp tục
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  type="button"
                  disabled={submitting}
                  onClick={handleGenerate}
                >
                  <FilePlus2 className="h-4 w-4" />
                  {submitting ? "Đang tạo đề..." : "Tạo Đề thi & Mở Biên tập"}
                </Button>
              )}
            </div>
          </Card>
        </div>

        {/* Right Live Summary Sidebar */}
        <div className="lg:col-span-4">
          <Card className="sticky top-20">
            <CardHeader>
              <CardTitle>Tóm tắt cấu hình</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2.5 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[var(--color-text-secondary)]">Tên đề:</span>
                <span className="truncate font-semibold">{title || "(Chưa nhập)"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--color-text-secondary)]">Ngành / Lớp:</span>
                <span className="font-medium">{selectedClass?.name ?? "-"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--color-text-secondary)]">Môn học:</span>
                <span className="font-medium">{selectedSubject?.name ?? "-"}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--color-text-secondary)]">Thời gian / Điểm:</span>
                <span className="font-medium">
                  {durationMinutes} phút • {totalPoints} điểm
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--color-text-secondary)]">Nguồn câu hỏi:</span>
                <span className="font-semibold text-blue-700 text-right">
                  {sourceMode === "OUTLINE"
                    ? selectedOutline?.title ?? "(Chưa chọn đề cương)"
                    : `${selectedLessonIds.length} bài học`}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--color-text-secondary)]">Số câu rút đề:</span>
                <span className="font-semibold text-right">
                  {sourceMode === "OUTLINE" && !blueprintId
                    ? `${mcqCount} TN • ${essayCount} TL • ${prayerCount} Kinh`
                    : blueprintId && selectedBlueprint
                      ? `${selectedBlueprint.validation.totalQuestions} câu (Ma trận)`
                      : `${questionCount} câu`}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[var(--color-text-secondary)]">Số mã đề:</span>
                <span className="font-semibold">{variantCount} mã (001...)</span>
              </div>
              {selectedBlueprint && (
                <div className="border-t border-[var(--color-border)] pt-2">
                  <div className="text-[var(--color-text-secondary)]">Ma trận áp dụng:</div>
                  <div className="mt-0.5 font-medium">{selectedBlueprint.title}</div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
