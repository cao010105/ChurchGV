"use client";

import React, { useState } from "react";
import type {
  ClassRecord,
  ContentGroup,
  DifficultyLevel,
  LessonRecord,
  QuestionType,
  SubjectRecord,
  TopicRecord,
} from "@/types/domain";
import { DIFFICULTY_LABELS, QUESTION_TYPE_LABELS } from "@/lib/question-labels";
import { filterLessonsByClass, filterTopicsByClass } from "@/lib/curriculum-filters";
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
import type {
  GeneratedQuestionDraft,
  GenerateQuestionsOutput,
} from "@/modules/ai-core/agents/question-creator-agent";
import type { QuestionReviewReport } from "@/modules/ai-core/agents/question-reviewer-agent";
import type {
  ClassificationSuggestion,
  DuplicateDetectionResult,
} from "@/modules/ai-core/agents/duplicate-classifier-agent";
import {
  Sparkles,
  RefreshCw,
  Save,
  ShieldCheck,
  SearchCheck,
  Tags,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";

interface QuestionIntelligencePanelProps {
  classes: ClassRecord[];
  subjects: SubjectRecord[];
  lessons: LessonRecord[];
  topics: TopicRecord[];
  onActivityRecorded?: () => void;
}

type SubTool = "creator" | "reviewer" | "duplicate";

const AI_STATUS_META: Record<
  QuestionReviewReport["aiStatus"],
  { label: string; variant: "success" | "warning" | "danger" | "navy" }
> = {
  PASS: { label: "Đạt yêu cầu sơ bộ", variant: "success" },
  WARNING: { label: "Có cảnh báo cần xem", variant: "warning" },
  FAIL: { label: "Chưa đạt – có lỗi rõ ràng", variant: "danger" },
  NEEDS_HUMAN_REVIEW: { label: "Cần Cha / Chuyên gia xem xét", variant: "navy" },
};

const DUP_LEVEL_META: Record<
  DuplicateDetectionResult["overallLevel"],
  { label: string; variant: "success" | "warning" | "danger" | "navy" }
> = {
  EXACT_DUPLICATE: { label: "Trùng hoàn toàn", variant: "danger" },
  HIGH_SIMILARITY: { label: "Tương đồng rất cao", variant: "warning" },
  RELATED_QUESTION: { label: "Câu hỏi liên quan", variant: "navy" },
  NO_SIGNIFICANT_MATCH: { label: "Không phát hiện trùng", variant: "success" },
};

export function QuestionIntelligencePanel({
  classes,
  subjects,
  lessons,
  topics,
  onActivityRecorded,
}: QuestionIntelligencePanelProps) {
  const [subTool, setSubTool] = useState<SubTool>("creator");

  // --- Agent 01: Question Creator ---
  const [departmentId, setDepartmentId] = useState("");
  const [classId, setClassId] = useState("");
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [lessonId, setLessonId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [questionType, setQuestionType] = useState<QuestionType>("SINGLE_CHOICE");
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("REMEMBER");
  const [quantity, setQuantity] = useState("3");
  const [sourceText, setSourceText] = useState("");
  const [extraInstructions, setExtraInstructions] = useState("");
  const [genResult, setGenResult] = useState<GenerateQuestionsOutput | null>(null);
  const [selectedIndexes, setSelectedIndexes] = useState<number[]>([]);

  // --- Agent 02: Question Reviewer ---
  const [revStem, setRevStem] = useState("");
  const [revType, setRevType] = useState<QuestionType>("SINGLE_CHOICE");
  const [revGroup, setRevGroup] = useState<ContentGroup>("DOCTRINE");
  const [revOptA, setRevOptA] = useState("");
  const [revOptB, setRevOptB] = useState("");
  const [revCorrect, setRevCorrect] = useState<"A" | "B" | "NONE">("A");
  const [revSource, setRevSource] = useState("");
  const [revReport, setRevReport] = useState<QuestionReviewReport | null>(null);

  // --- Agent 03: Duplicate & Classifier ---
  const [dupStem, setDupStem] = useState("");
  const [dupResult, setDupResult] = useState<DuplicateDetectionResult | null>(null);
  const [classifyResult, setClassifyResult] =
    useState<ClassificationSuggestion | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const { notifySuccess, notifyError, confirm } = useGlobalNotification();

  const filteredLessons = filterLessonsByClass(lessons, classId, subjectId);
  const filteredTopics = filterTopicsByClass(
    topics,
    lessons,
    classId,
    subjectId,
    lessonId || undefined
  );

  async function handleGenerate(e?: React.FormEvent) {
    if (e) e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!departmentId || !classId) {
      setError("Vui lòng chọn Ngành trước, sau đó chọn Lớp học.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/ai/generate-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "generate",
          department_id: departmentId,
          class_id: classId,
          subject_id: subjectId,
          lesson_id: lessonId || undefined,
          topic_id: topicId || undefined,
          question_type: questionType,
          difficulty_level: difficulty,
          quantity: Number(quantity) || 3,
          source_text: sourceText,
          additional_instructions: extraInstructions,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.details?.[0]?.message ?? data.error ?? "Tạo câu hỏi thất bại.");
      } else {
        setGenResult(data.result);
        setSelectedIndexes(
          (data.result.questions as GeneratedQuestionDraft[]).map((_, i) => i)
        );
        onActivityRecorded?.();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveDrafts() {
    if (!genResult) return;
    const chosen = genResult.questions.filter((_, i) => selectedIndexes.includes(i));
    if (chosen.length === 0) {
      setError("Vui lòng chọn ít nhất 1 câu hỏi để lưu bản nháp.");
      return;
    }
    const ok = await confirm({
      title: "Lưu câu hỏi vào Ngân hàng câu hỏi?",
      message: `Lưu ${chosen.length} câu hỏi này ở trạng thái Bản nháp (chưa phê duyệt)?`,
      confirmLabel: "Lưu Bản nháp",
      cancelLabel: "Hủy",
    });
    if (!ok) {
      return;
    }
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const res = await fetch("/api/ai/generate-questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "save_drafts",
          department_id: departmentId,
          class_id: classId,
          subject_id: subjectId,
          lesson_id: lessonId || undefined,
          topic_id: topicId || undefined,
          questions: chosen,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error ?? "Không thể lưu bản nháp câu hỏi.";
        setError(msg);
        notifyError({ title: "Lưu bản nháp thất bại", message: msg });
      } else {
        const msg = `Đã lưu ${data.saved.savedCount} câu hỏi ở trạng thái Bản nháp. Vào mục "Câu hỏi của tôi" để rà soát và gửi phê duyệt.`;
        setSuccess(msg);
        notifySuccess({
          title: "Lưu câu hỏi bản nháp thành công!",
          message: msg,
          details: [
            { label: "Số câu hỏi đã lưu", value: `${data.saved.savedCount} câu` },
            { label: "Trạng thái", value: "Bản nháp (chờ giáo lý viên rà soát)" },
          ],
          actions: [{ label: "Mở Câu hỏi của tôi", href: "/my-questions" }],
        });
        onActivityRecorded?.();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleReview(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const options =
        revType === "SINGLE_CHOICE" ||
        revType === "MULTIPLE_CHOICE" ||
        revType === "TRUE_FALSE"
          ? [
              {
                option_key: "A",
                content_html: revOptA,
                is_correct: revCorrect === "A",
              },
              {
                option_key: "B",
                content_html: revOptB,
                is_correct: revCorrect === "B",
              },
            ].filter((o) => o.content_html.trim())
          : [];

      const res = await fetch("/api/ai/review-question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          stem_html: revStem,
          question_type: revType,
          content_group: revGroup,
          options,
          source_reference: revSource,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể kiểm tra câu hỏi.");
      } else {
        setRevReport(data.report);
        onActivityRecorded?.();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleDetectDuplicates() {
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const res = await fetch("/api/ai/detect-duplicates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stem_html: dupStem }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể kiểm tra trùng lặp.");
      } else {
        setDupResult(data.result);
        onActivityRecorded?.();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleClassify() {
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const res = await fetch("/api/ai/classify-question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stem_html: dupStem }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể phân loại câu hỏi.");
      } else {
        setClassifyResult(data.suggestion);
        onActivityRecorded?.();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Sub-tool Switcher */}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={subTool === "creator" ? "default" : "outline"}
          onClick={() => setSubTool("creator")}
        >
          <Sparkles className="h-4 w-4" />
          1. Trợ lý Tạo câu hỏi (Lưu nháp)
        </Button>
        <Button
          type="button"
          size="sm"
          variant={subTool === "reviewer" ? "default" : "outline"}
          onClick={() => setSubTool("reviewer")}
        >
          <ShieldCheck className="h-4 w-4" />
          2. Kiểm tra chất lượng (8 tiêu chí)
        </Button>
        <Button
          type="button"
          size="sm"
          variant={subTool === "duplicate" ? "default" : "outline"}
          onClick={() => setSubTool("duplicate")}
        >
          <SearchCheck className="h-4 w-4" />
          3. Phát hiện trùng &amp; Phân loại
        </Button>
      </div>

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

      {/* SUB-TOOL 1: QUESTION CREATOR */}
      {subTool === "creator" && (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Tạo câu hỏi thi bằng Trợ lý AI</CardTitle>
              <CardDescription>
                Chọn đúng Ngành → Lớp → Môn học và chủ đề thực tế trong hệ thống.
                Mọi câu hỏi được lưu ở trạng thái Bản nháp để giáo lý viên rà
                soát trước khi gửi duyệt.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleGenerate} className="space-y-4">
                <DepartmentClassSelector
                  departmentId={departmentId}
                  classId={classId}
                  onDepartmentChange={(d) => {
                    setDepartmentId(d);
                    setClassId("");
                    setLessonId("");
                    setTopicId("");
                  }}
                  onClassChange={(c) => {
                    setClassId(c);
                    setLessonId("");
                    setTopicId("");
                  }}
                  allClasses={classes}
                  required
                />

                <div className="grid gap-3 md:grid-cols-3">
                  <select
                    value={subjectId}
                    onChange={(e) => {
                      setSubjectId(e.target.value);
                      setTopicId("");
                      setLessonId("");
                    }}
                    className="h-10 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
                    required
                  >
                    <option value="">-- Chọn môn học --</option>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={lessonId}
                    onChange={(e) => {
                      const nextLesson = e.target.value;
                      setLessonId(nextLesson);
                      if (
                        topicId &&
                        !filterTopicsByClass(
                          topics,
                          lessons,
                          classId,
                          subjectId,
                          nextLesson || undefined
                        ).some((t) => t.id === topicId)
                      ) {
                        setTopicId("");
                      }
                    }}
                    disabled={!classId || filteredLessons.length === 0}
                    className="h-10 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <option value="">
                      {!classId
                        ? "-- Chọn lớp trước --"
                        : filteredLessons.length === 0
                          ? "-- Lớp này chưa có bài học --"
                          : "-- Chọn bài học (tùy chọn) --"}
                    </option>
                    {filteredLessons.map((l) => (
                      <option key={l.id} value={l.id}>
                        Bài {l.lesson_number}: {l.title}
                      </option>
                    ))}
                  </select>

                  <select
                    value={topicId}
                    onChange={(e) => setTopicId(e.target.value)}
                    disabled={!classId || filteredTopics.length === 0}
                    className="h-10 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <option value="">
                      {!classId
                        ? "-- Chọn lớp trước --"
                        : filteredTopics.length === 0
                          ? "-- Lớp này chưa có chủ đề --"
                          : "-- Chọn chủ đề (khuyên dùng) --"}
                    </option>
                    {filteredTopics.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-3 md:grid-cols-3">
                  <select
                    value={questionType}
                    onChange={(e) =>
                      setQuestionType(e.target.value as QuestionType)
                    }
                    className="h-10 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
                  >
                    {(Object.keys(QUESTION_TYPE_LABELS) as QuestionType[]).map(
                      (k) => (
                        <option key={k} value={k}>
                          {QUESTION_TYPE_LABELS[k]}
                        </option>
                      )
                    )}
                  </select>

                  <select
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(e.target.value as DifficultyLevel)
                    }
                    className="h-10 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
                  >
                    {(Object.keys(DIFFICULTY_LABELS) as DifficultyLevel[]).map(
                      (k) => (
                        <option key={k} value={k}>
                          {DIFFICULTY_LABELS[k]}
                        </option>
                      )
                    )}
                  </select>

                  <Input
                    type="number"
                    min={1}
                    max={10}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="Số câu (1–10)"
                    title="Số câu hỏi muốn tạo (tối đa 10 câu mỗi lần)"
                  />
                </div>

                <textarea
                  rows={3}
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  placeholder="Dán đoạn tài liệu giáo lý hoặc đoạn Kinh Thánh làm nguồn (tùy chọn)..."
                  className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm"
                />

                <Input
                  value={extraInstructions}
                  onChange={(e) => setExtraInstructions(e.target.value)}
                  placeholder="Yêu cầu bổ sung (VD: ưu tiên câu hỏi tình huống gần gũi thiếu nhi...)"
                />

                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={busy}>
                    <Sparkles className="h-4 w-4" />
                    {busy ? "Đang soạn câu hỏi..." : "Tạo câu hỏi nháp"}
                  </Button>
                  {genResult && (
                    <Button
                      type="button"
                      variant="outline"
                      disabled={busy}
                      onClick={() => handleGenerate()}
                    >
                      <RefreshCw className="h-4 w-4" />
                      Tạo lại bộ mới
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>

          {genResult && (
            <Card>
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
                <div>
                  <CardTitle>
                    Câu hỏi đề xuất ({genResult.questions.length} câu)
                  </CardTitle>
                  <CardDescription>
                    {genResult.className} • {genResult.subjectName}
                    {genResult.topicName ? ` • ${genResult.topicName}` : ""}
                  </CardDescription>
                </div>
                <Button
                  type="button"
                  disabled={busy || selectedIndexes.length === 0}
                  onClick={handleSaveDrafts}
                >
                  <Save className="h-4 w-4" />
                  Lưu {selectedIndexes.length} câu làm Bản nháp
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                {genResult.questions.map((q, idx) => {
                  const checked = selectedIndexes.includes(idx);
                  return (
                    <div
                      key={idx}
                      className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-4 text-sm"
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setSelectedIndexes((prev) =>
                              e.target.checked
                                ? [...prev, idx]
                                : prev.filter((i) => i !== idx)
                            )
                          }
                          className="mt-1 h-4 w-4 accent-[var(--color-primary)]"
                        />
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="font-semibold text-[var(--color-text-primary)]">
                            Câu {idx + 1}: {q.stem_html}
                          </div>
                          {q.options.length > 0 && (
                            <div className="grid gap-1.5 sm:grid-cols-2">
                              {q.options.map((o) => (
                                <div
                                  key={o.option_key}
                                  className={`rounded-md border px-2.5 py-1.5 text-xs ${
                                    o.is_correct
                                      ? "border-emerald-300 bg-emerald-50 font-medium text-emerald-900"
                                      : "border-[var(--color-border)] bg-[var(--color-surface-subtle)]"
                                  }`}
                                >
                                  <strong>{o.option_key}.</strong> {o.content_html}
                                </div>
                              ))}
                            </div>
                          )}
                          {q.answer_key_text && (
                            <p className="text-xs text-emerald-800">
                              <strong>Đáp án gợi ý:</strong> {q.answer_key_text}
                            </p>
                          )}
                          <p className="text-xs text-[var(--color-text-secondary)]">
                            <strong>Giải thích:</strong> {q.explanation_html}
                          </p>
                          <div className="flex flex-wrap gap-2 text-xs">
                            <Badge variant="muted">
                              Nguồn: {q.source_reference}
                            </Badge>
                            {q.scripture_citation && (
                              <Badge variant="navy">
                                Kinh Thánh: {q.scripture_citation}
                              </Badge>
                            )}
                          </div>
                          {q.evidence_warning && (
                            <div className="flex items-start gap-1.5 text-xs text-amber-700">
                              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                              <span>{q.evidence_warning}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* SUB-TOOL 2: QUESTION REVIEWER */}
      {subTool === "reviewer" && (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Kiểm tra chất lượng câu hỏi trước khi gửi duyệt</CardTitle>
              <CardDescription>
                Đánh giá theo 8 tiêu chí sư phạm &amp; giáo lý. Trạng thái đánh
                giá AI chỉ mang tính hỗ trợ, không thay thế phê duyệt.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleReview} className="space-y-4">
                <div className="grid gap-3 md:grid-cols-2">
                  <select
                    value={revType}
                    onChange={(e) => setRevType(e.target.value as QuestionType)}
                    className="h-10 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
                  >
                    {(Object.keys(QUESTION_TYPE_LABELS) as QuestionType[]).map(
                      (k) => (
                        <option key={k} value={k}>
                          {QUESTION_TYPE_LABELS[k]}
                        </option>
                      )
                    )}
                  </select>
                  <select
                    value={revGroup}
                    onChange={(e) => setRevGroup(e.target.value as ContentGroup)}
                    className="h-10 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
                  >
                    <option value="DOCTRINE">Giáo lý</option>
                    <option value="BIBLE">Kinh Thánh</option>
                    <option value="THEOLOGY">Thần học</option>
                    <option value="GENERAL">Kiến thức chung</option>
                  </select>
                </div>

                <textarea
                  rows={3}
                  value={revStem}
                  onChange={(e) => setRevStem(e.target.value)}
                  placeholder="Nhập nội dung câu hỏi cần kiểm tra..."
                  required
                  className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm"
                />

                <div className="grid gap-3 md:grid-cols-3">
                  <Input
                    value={revOptA}
                    onChange={(e) => setRevOptA(e.target.value)}
                    placeholder="Phương án A (nếu trắc nghiệm)"
                  />
                  <Input
                    value={revOptB}
                    onChange={(e) => setRevOptB(e.target.value)}
                    placeholder="Phương án B (nếu trắc nghiệm)"
                  />
                  <select
                    value={revCorrect}
                    onChange={(e) =>
                      setRevCorrect(e.target.value as "A" | "B" | "NONE")
                    }
                    className="h-10 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
                  >
                    <option value="A">Đáp án đúng: A</option>
                    <option value="B">Đáp án đúng: B</option>
                    <option value="NONE">Chưa chọn đáp án đúng</option>
                  </select>
                </div>

                <Input
                  value={revSource}
                  onChange={(e) => setRevSource(e.target.value)}
                  placeholder="Nguồn tham khảo / Trích dẫn Kinh Thánh (nếu có)"
                />

                <Button type="submit" disabled={busy}>
                  <ShieldCheck className="h-4 w-4" />
                  {busy ? "Đang kiểm tra..." : "Kiểm tra 8 tiêu chí"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {revReport && (
            <Card>
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
                <CardTitle>Kết quả Đánh giá Chất lượng</CardTitle>
                <Badge variant={AI_STATUS_META[revReport.aiStatus].variant}>
                  {AI_STATUS_META[revReport.aiStatus].label}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {(
                    [
                      ["Chính tả & Ngữ pháp", revReport.scores.grammar],
                      ["Độ rõ ràng", revReport.scores.clarity],
                      ["Tính chính xác", revReport.scores.accuracy],
                      ["Chất lượng đáp án", revReport.scores.answerQuality],
                      ["Mức độ khó", revReport.scores.difficulty],
                      ["Phù hợp lứa tuổi", revReport.scores.ageSuitability],
                      ["Độ tin cậy nguồn", revReport.scores.sourceReliability],
                      ["Mức độ không trùng", revReport.scores.duplication],
                    ] as const
                  ).map(([label, item]) => (
                    <div
                      key={label}
                      className="rounded-[var(--radius-md)] border border-[var(--color-border)] p-3"
                    >
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span>{label}</span>
                        <span className="text-[var(--color-primary)]">
                          {item.score}/100
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                        {item.note}
                      </p>
                    </div>
                  ))}
                </div>

                {revReport.errors.length > 0 && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                    <div className="font-semibold">Lỗi cần sửa ngay:</div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4">
                      {revReport.errors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {revReport.warnings.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    <div className="font-semibold">Cảnh báo cần lưu ý:</div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4">
                      {revReport.warnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {revReport.suggestions.length > 0 && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                    <div className="font-semibold">Đề xuất cải thiện:</div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4">
                      {revReport.suggestions.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* SUB-TOOL 3: DUPLICATE DETECTOR & SMART CLASSIFIER */}
      {subTool === "duplicate" && (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Phát hiện Câu hỏi Trùng &amp; Phân loại Thông minh</CardTitle>
              <CardDescription>
                So khớp nội dung câu hỏi với toàn bộ Ngân hàng câu hỏi hiện có và
                gợi ý Ngành, Lớp, Môn học, Chủ đề, Độ khó phù hợp.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <textarea
                rows={3}
                value={dupStem}
                onChange={(e) => setDupStem(e.target.value)}
                placeholder="Nhập nội dung câu hỏi cần kiểm tra trùng lặp hoặc phân loại..."
                className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={busy || dupStem.trim().length < 3}
                  onClick={handleDetectDuplicates}
                >
                  <SearchCheck className="h-4 w-4" />
                  Kiểm tra trùng lặp
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy || dupStem.trim().length < 3}
                  onClick={handleClassify}
                >
                  <Tags className="h-4 w-4" />
                  Gợi ý phân loại tự động
                </Button>
              </div>
            </CardContent>
          </Card>

          {dupResult && (
            <Card>
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
                <CardTitle>Kết quả Kiểm tra Trùng lặp</CardTitle>
                <Badge variant={DUP_LEVEL_META[dupResult.overallLevel].variant}>
                  {DUP_LEVEL_META[dupResult.overallLevel].label}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p className="text-xs text-[var(--color-text-secondary)]">
                  {dupResult.recommendation}
                </p>
                {dupResult.matches.length === 0 ? (
                  <div className="flex items-center gap-2 text-xs text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Không có câu hỏi trùng lặp nào trong ngân hàng.</span>
                  </div>
                ) : (
                  <div className="divide-y divide-[var(--color-border)]/70">
                    {dupResult.matches.map((m) => (
                      <div key={m.questionId} className="py-2.5 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--color-text-primary)]">
                            {m.questionCode} — Tương đồng {m.similarityPercent}%
                          </span>
                          <Badge variant={DUP_LEVEL_META[m.level].variant}>
                            {DUP_LEVEL_META[m.level].label}
                          </Badge>
                        </div>
                        <p className="mt-1 text-[var(--color-text-primary)]">
                          {m.stem}
                        </p>
                        <p className="mt-0.5 text-[var(--color-text-secondary)]">
                          {m.recommendation}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {classifyResult && (
            <Card>
              <CardHeader>
                <CardTitle>Gợi ý Phân loại Câu hỏi</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-md border border-[var(--color-border)] p-3">
                  <div className="text-[var(--color-text-secondary)]">Ngành</div>
                  <div className="mt-0.5 font-semibold">
                    {classifyResult.suggestedDepartmentName}
                  </div>
                </div>
                <div className="rounded-md border border-[var(--color-border)] p-3">
                  <div className="text-[var(--color-text-secondary)]">Lớp học</div>
                  <div className="mt-0.5 font-semibold">
                    {classifyResult.suggestedClassName}
                  </div>
                </div>
                <div className="rounded-md border border-[var(--color-border)] p-3">
                  <div className="text-[var(--color-text-secondary)]">Môn học</div>
                  <div className="mt-0.5 font-semibold">
                    {classifyResult.suggestedSubjectName}
                  </div>
                </div>
                <div className="rounded-md border border-[var(--color-border)] p-3">
                  <div className="text-[var(--color-text-secondary)]">Chủ đề</div>
                  <div className="mt-0.5 font-semibold">
                    {classifyResult.suggestedTopicName}
                  </div>
                </div>
                <div className="rounded-md border border-[var(--color-border)] p-3">
                  <div className="text-[var(--color-text-secondary)]">
                    Dạng câu hỏi &amp; Độ khó
                  </div>
                  <div className="mt-0.5 font-semibold">
                    {QUESTION_TYPE_LABELS[classifyResult.suggestedQuestionType]} •{" "}
                    {DIFFICULTY_LABELS[classifyResult.suggestedDifficulty]}
                  </div>
                </div>
                <div className="rounded-md border border-[var(--color-border)] p-3">
                  <div className="text-[var(--color-text-secondary)]">
                    Trích dẫn Kinh Thánh nhận diện
                  </div>
                  <div className="mt-0.5 font-semibold">
                    {classifyResult.detectedScriptureRef || "Không có trích dẫn"}
                  </div>
                </div>
                <div className="rounded-md border border-[var(--color-border)] p-3 sm:col-span-2 lg:col-span-3">
                  <div className="text-[var(--color-text-secondary)]">
                    Mục tiêu kiến thức
                  </div>
                  <div className="mt-0.5 font-medium">
                    {classifyResult.knowledgeObjective}
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

