"use client";

import React, { useState } from "react";
import type {
  ClassRecord,
  DifficultyLevel,
  LessonRecord,
  QuestionType,
  SubjectRecord,
  TopicRecord,
} from "@/types/domain";
import type { QuestionListItem } from "@/lib/services/question-service";
import { DIFFICULTY_LABELS, QUESTION_TYPE_LABELS } from "@/lib/question-labels";
import { filterLessonsByClass, filterTopicsByClass } from "@/lib/curriculum-filters";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { DepartmentClassSelector } from "@/components/shared/department-class-selector";
import { LessonMultiSelector } from "@/components/shared/lesson-multi-selector";
import { useGlobalNotification } from "@/components/notifications/global-notification-provider";
import { buildQuestionCreatedNotification } from "@/components/notifications/notification-queue";
import { FieldTooltip } from "@/components/shared/guide-panel";
import { Eye, Plus, Trash2, X } from "lucide-react";

interface OptionDraft {
  option_key: string;
  content_html: string;
  match_target_text: string;
  is_correct: boolean;
}

interface QuestionFormModalProps {
  classes: ClassRecord[];
  subjects: SubjectRecord[];
  lessons?: LessonRecord[];
  topics?: TopicRecord[];
  editingQuestion?: QuestionListItem | null;
  onClose: () => void;
  onSaved: () => void;
}

function defaultOptionsForType(type: QuestionType): OptionDraft[] {
  if (type === "TRUE_FALSE") {
    return [
      { option_key: "A", content_html: "Đúng", match_target_text: "", is_correct: true },
      { option_key: "B", content_html: "Sai", match_target_text: "", is_correct: false },
    ];
  }
  if (type === "MATCHING") {
    return [
      { option_key: "1", content_html: "", match_target_text: "", is_correct: true },
      { option_key: "2", content_html: "", match_target_text: "", is_correct: true },
    ];
  }
  if (type === "SINGLE_CHOICE" || type === "MULTIPLE_CHOICE") {
    return [
      { option_key: "A", content_html: "", match_target_text: "", is_correct: true },
      { option_key: "B", content_html: "", match_target_text: "", is_correct: false },
      { option_key: "C", content_html: "", match_target_text: "", is_correct: false },
      { option_key: "D", content_html: "", match_target_text: "", is_correct: false },
    ];
  }
  return [];
}

export function QuestionFormModal({
  classes,
  subjects,
  lessons = [],
  topics = [],
  editingQuestion,
  onClose,
  onSaved,
}: QuestionFormModalProps) {
  const existingVer = editingQuestion?.current_version;
  const existingAnswer = existingVer
    ? ((JSON.parse(existingVer.answer_key_json || "{}") as { text?: string }).text ?? "")
    : "";
  const existingRubric = existingVer
    ? ((JSON.parse(existingVer.rubric_json || "{}") as { text?: string }).text ?? "")
    : "";
  const existingAttachments = existingVer
    ? (JSON.parse(existingVer.attachment_ids_json || "[]") as string[])
    : [];

  const initialClassRecord = editingQuestion
    ? classes.find((c) => c.id === editingQuestion.class_id)
    : undefined;
  const [departmentId, setDepartmentId] = useState(
    initialClassRecord?.node_type === "CLASS"
      ? initialClassRecord.parent_id
      : initialClassRecord?.node_type === "SECTOR"
        ? initialClassRecord.id
        : ""
  );
  const [classId, setClassId] = useState(
    initialClassRecord?.node_type === "CLASS" ? initialClassRecord.id : ""
  );
  const [subjectId, setSubjectId] = useState(
    editingQuestion?.subject_id ?? subjects[0]?.id ?? ""
  );
  const [lessonIds, setLessonIds] = useState<string[]>(() => {
    if (editingQuestion?.lesson_ids && editingQuestion.lesson_ids.length > 0) {
      return editingQuestion.lesson_ids;
    }
    return editingQuestion?.lesson_id ? [editingQuestion.lesson_id] : [];
  });
  const [topicId, setTopicId] = useState(editingQuestion?.topic_id ?? "");
  const [questionType, setQuestionType] = useState<QuestionType>(
    editingQuestion?.question_type ?? "SINGLE_CHOICE"
  );
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(
    editingQuestion?.difficulty_level ?? "REMEMBER"
  );
  const [stemHtml, setStemHtml] = useState(existingVer?.stem_html ?? "");
  const [passageText, setPassageText] = useState(existingVer?.passage_text ?? "");
  const [scriptureCitation, setScriptureCitation] = useState(
    existingVer?.scripture_citation ?? ""
  );
  const [imageUrl, setImageUrl] = useState(existingAttachments[0] ?? "");
  const [options, setOptions] = useState<OptionDraft[]>(
    editingQuestion && editingQuestion.options.length > 0
      ? editingQuestion.options.map((o) => ({
          option_key: o.option_key,
          content_html: o.content_html,
          match_target_text: o.match_target_text,
          is_correct: o.is_correct,
        }))
      : defaultOptionsForType("SINGLE_CHOICE")
  );
  const [answerKeyText, setAnswerKeyText] = useState(existingAnswer);
  const [explanationHtml, setExplanationHtml] = useState(
    existingVer?.explanation_html ?? ""
  );
  const [rubricText, setRubricText] = useState(existingRubric);
  const [suggestedPoints, setSuggestedPoints] = useState(
    String(existingVer?.suggested_points ?? 1)
  );
  const [sourceReference, setSourceReference] = useState(
    existingVer?.source_reference ?? ""
  );
  const [notes, setNotes] = useState(existingVer?.notes ?? "");
  const [previewMode, setPreviewMode] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { notify, notifyError } = useGlobalNotification();

  const isChoice =
    questionType === "SINGLE_CHOICE" ||
    questionType === "MULTIPLE_CHOICE" ||
    questionType === "TRUE_FALSE";

  function handleTypeChange(nextType: QuestionType) {
    setQuestionType(nextType);
    setOptions(defaultOptionsForType(nextType));
  }

  function toggleCorrect(idx: number) {
    setOptions((prev) =>
      prev.map((opt, i) => {
        if (questionType === "SINGLE_CHOICE" || questionType === "TRUE_FALSE") {
          return { ...opt, is_correct: i === idx };
        }
        return i === idx ? { ...opt, is_correct: !opt.is_correct } : opt;
      })
    );
  }

  function addOption() {
    const nextKey =
      questionType === "MATCHING"
        ? String(options.length + 1)
        : String.fromCharCode(65 + options.length);
    setOptions((prev) => [
      ...prev,
      {
        option_key: nextKey,
        content_html: "",
        match_target_text: "",
        is_correct: questionType === "MATCHING",
      },
    ]);
  }

  async function submitForm(submitImmediately: boolean) {
    setError(null);
    if (!departmentId || !classId) {
      const msg = "Vui lòng chọn đầy đủ Ngành và Lớp trước khi lưu câu hỏi.";
      setError(msg);
      return;
    }
    if (lessonIds.length === 0) {
      const msg = "Vui lòng chọn ít nhất một Bài học thuộc lớp đã chọn.";
      setError(msg);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        department_id: departmentId,
        class_id: classId,
        subject_id: subjectId,
        lesson_id: lessonIds[0] ?? "",
        lesson_ids: lessonIds,
        require_lessons: true,
        topic_id: topicId,
        question_type: questionType,
        difficulty_level: difficulty,
        stem_html: stemHtml,
        passage_text: passageText,
        scripture_citation: scriptureCitation,
        options: isChoice || questionType === "MATCHING" ? options : [],
        answer_key_text: answerKeyText,
        explanation_html: explanationHtml,
        rubric_text: rubricText,
        suggested_points: Number(suggestedPoints) || 1,
        source_reference: sourceReference,
        notes,
        image_url: imageUrl,
        submit_immediately: submitImmediately,
      };

      const url = editingQuestion
        ? `/api/questions/${editingQuestion.id}`
        : "/api/questions";
      const method = editingQuestion ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        const detailMsg = data.details?.[0]?.message;
        const errMsg = detailMsg ?? data.error ?? "Không thể lưu câu hỏi.";
        setError(errMsg);
        notifyError({
          title: editingQuestion
            ? "Không thể cập nhật câu hỏi"
            : "Không thể thêm câu hỏi",
          message: errMsg,
          nextStepText:
            "Nội dung bạn đã soạn vẫn được giữ nguyên trên biểu mẫu để chỉnh sửa lại.",
        });
      } else {
        const deptName = classes.find((c) => c.id === departmentId)?.name;
        const clsName = classes.find((c) => c.id === classId)?.name;
        const subName = subjects.find((s) => s.id === subjectId)?.name;
        const topName = topics.find((t) => t.id === topicId)?.name;
        const savedCode =
          data.question?.code ?? editingQuestion?.code ?? "";

        notify(
          buildQuestionCreatedNotification({
            isEdit: Boolean(editingQuestion),
            questionText: stemHtml,
            questionCode: savedCode,
            departmentName: deptName,
            className: clsName,
            subjectName: subName,
            topicName: topName,
            submittedForApproval: submitImmediately,
          })
        );
        onSaved();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              {editingQuestion
                ? `Chỉnh sửa câu hỏi ${editingQuestion.code}`
                : "Soạn câu hỏi đề xuất mới"}
            </h2>
            <p className="text-xs text-slate-500">
              {editingQuestion?.status === "APPROVED"
                ? "Câu hỏi đã duyệt: chỉnh sửa sẽ tạo phiên bản mới chuyển chờ duyệt, không ghi đè bản đã duyệt."
                : "Câu hỏi mới chỉ vào danh sách đề xuất / hàng chờ duyệt, không vào thẳng ngân hàng chính thức."}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setPreviewMode((v) => !v)}
            >
              <Eye className="h-3.5 w-3.5" />
              {previewMode ? "Quay lại sửa" : "Xem trước"}
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
              {error}
            </div>
          )}

          {previewMode ? (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-5">
              <div className="flex flex-wrap gap-2">
                <Badge variant="navy">{QUESTION_TYPE_LABELS[questionType]}</Badge>
                <Badge>{DIFFICULTY_LABELS[difficulty]}</Badge>
                <Badge variant="muted">{suggestedPoints} điểm</Badge>
              </div>
              {passageText && (
                <blockquote className="rounded-lg border-l-4 border-[#1e3a5f] bg-white p-3 text-sm italic text-slate-700">
                  {passageText}
                  {scriptureCitation && (
                    <div className="mt-1 text-right text-xs font-semibold not-italic text-slate-500">
                      — {scriptureCitation}
                    </div>
                  )}
                </blockquote>
              )}
              {imageUrl && (
                <div className="text-xs text-slate-500">
                  Hình ảnh đính kèm: <span className="font-medium">{imageUrl}</span>
                </div>
              )}
              <div className="text-base font-medium text-slate-900">
                {stemHtml || "(Chưa nhập nội dung câu hỏi)"}
              </div>
              {isChoice && (
                <ul className="space-y-2 text-sm">
                  {options.map((opt) => (
                    <li
                      key={opt.option_key}
                      className={`rounded-lg border p-2.5 ${
                        opt.is_correct
                          ? "border-emerald-300 bg-emerald-50 font-medium text-emerald-900"
                          : "border-slate-200 bg-white text-slate-700"
                      }`}
                    >
                      <strong>{opt.option_key}.</strong> {opt.content_html}
                    </li>
                  ))}
                </ul>
              )}
              {questionType === "MATCHING" && (
                <div className="grid gap-2 text-sm">
                  {options.map((opt) => (
                    <div
                      key={opt.option_key}
                      className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-2.5"
                    >
                      <span>{opt.content_html}</span>
                      <span className="text-slate-400">↔</span>
                      <span className="font-medium text-emerald-800">
                        {opt.match_target_text}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {answerKeyText && (
                <div className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-900">
                  <strong>Đáp án:</strong> {answerKeyText}
                </div>
              )}
              {explanationHtml && (
                <div className="text-xs text-slate-600">
                  <strong>Giải thích:</strong> {explanationHtml}
                </div>
              )}
              {sourceReference && (
                <div className="text-xs text-slate-500">
                  <strong>Nguồn tham khảo:</strong> {sourceReference}
                </div>
              )}
            </div>
          ) : (
            <>
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wide text-blue-800">
                  1. Phân loại Ngành – Lớp – Bài học
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <DepartmentClassSelector
                    departmentId={departmentId}
                    classId={classId}
                    onDepartmentChange={(nextDept) => {
                      setDepartmentId(nextDept);
                      setClassId("");
                      setLessonIds([]);
                      setTopicId("");
                    }}
                    onClassChange={(nextClass) => {
                      setClassId(nextClass);
                      setLessonIds([]);
                      setTopicId("");
                    }}
                    allClasses={classes}
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Môn học <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={subjectId}
                    onChange={(e) => {
                      setSubjectId(e.target.value);
                      setLessonIds([]);
                      setTopicId("");
                    }}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    {subjects.length === 0 ? (
                      <option value="">-- Chưa có môn học --</option>
                    ) : (
                      subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Chủ đề (dùng cho Ma trận đề thi)
                    <FieldTooltip text="Chọn chủ đề thuộc lớp đã chọn để hệ thống đối chiếu đúng khi tạo ma trận đề thi." />
                  </label>
                  <select
                    value={topicId}
                    onChange={(e) => setTopicId(e.target.value)}
                    disabled={
                      !classId ||
                      filterTopicsByClass(
                        topics,
                        lessons,
                        classId,
                        subjectId,
                        lessonIds[0] || undefined
                      ).length === 0
                    }
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                  >
                    <option value="">
                      {!classId
                        ? "-- Vui lòng chọn lớp trước --"
                        : filterTopicsByClass(
                              topics,
                              lessons,
                              classId,
                              subjectId,
                              lessonIds[0] || undefined
                            ).length === 0
                          ? "-- Lớp này chưa có chủ đề --"
                          : "-- Chọn Chủ đề --"}
                    </option>
                    {filterTopicsByClass(
                      topics,
                      lessons,
                      classId,
                      subjectId,
                      lessonIds[0] || undefined
                    ).map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <LessonMultiSelector
                    classId={classId}
                    lessons={filterLessonsByClass(lessons, classId, subjectId)}
                    selectedLessonIds={lessonIds}
                    onChange={(nextIds) => {
                      setLessonIds(nextIds);
                      if (
                        topicId &&
                        !filterTopicsByClass(
                          topics,
                          lessons,
                          classId,
                          subjectId,
                          nextIds[0] || undefined
                        ).some((t) => t.id === topicId)
                      ) {
                        setTopicId("");
                      }
                    }}
                    label="Bài học áp dụng (có thể chọn 1 hoặc nhiều bài học thuộc lớp)"
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Loại câu hỏi (9 loại)
                    <FieldTooltip text="Chọn đúng định dạng câu hỏi (trắc nghiệm 1 đáp án, nhiều đáp án, đúng/sai, tự luận...)." />
                  </label>
                  <select
                    value={questionType}
                    onChange={(e) =>
                      handleTypeChange(e.target.value as QuestionType)
                    }
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    {(Object.keys(QUESTION_TYPE_LABELS) as QuestionType[]).map(
                      (k) => (
                        <option key={k} value={k}>
                          {QUESTION_TYPE_LABELS[k]}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Mức độ khó
                      <FieldTooltip text="Phân loại theo 4 mức nhận thức (Nhận biết, Thông hiểu, Vận dụng, Vận dụng cao) phục vụ ma trận đề." />
                    </label>
                    <select
                      value={difficulty}
                      onChange={(e) =>
                        setDifficulty(e.target.value as DifficultyLevel)
                      }
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    >
                      {(Object.keys(DIFFICULTY_LABELS) as DifficultyLevel[]).map(
                        (k) => (
                          <option key={k} value={k}>
                            {DIFFICULTY_LABELS[k]}
                          </option>
                        )
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Điểm đề xuất
                    </label>
                    <Input
                      type="number"
                      step="0.25"
                      min="0.25"
                      value={suggestedPoints}
                      onChange={(e) => setSuggestedPoints(e.target.value)}
                    />
                  </div>
                </div>
              </div>
              </div>

              <div className="pt-1 text-xs font-semibold uppercase tracking-wide text-blue-800">
                2. Nội dung câu hỏi & Đáp án
              </div>

              {questionType === "PASSAGE_SCRIPTURE" && (
                <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <label className="block text-xs font-medium text-slate-700">
                    Đoạn văn / Trích đoạn Kinh Thánh
                  </label>
                  <textarea
                    rows={3}
                    value={passageText}
                    onChange={(e) => setPassageText(e.target.value)}
                    placeholder="Nhập đoạn Kinh Thánh hoặc văn bản..."
                    className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm"
                  />
                  <Input
                    value={scriptureCitation}
                    onChange={(e) => setScriptureCitation(e.target.value)}
                    placeholder="Trích dẫn (VD: Mt 5,1-12)"
                  />
                </div>
              )}

              {questionType === "IMAGE_BASED" && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Đường dẫn hình ảnh đính kèm
                  </label>
                  <Input
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... hoặc ID tệp Google Drive"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Nội dung câu hỏi
                </label>
                <textarea
                  rows={3}
                  value={stemHtml}
                  onChange={(e) => setStemHtml(e.target.value)}
                  placeholder="Nhập nội dung câu hỏi rõ ràng..."
                  className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm focus:border-[#1e3a5f] focus:outline-none"
                />
              </div>

              {(isChoice || questionType === "MATCHING") && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-700">
                      {questionType === "MATCHING"
                        ? "Các cặp nối cột (Cột A ↔ Cột B)"
                        : "Các phương án trả lời (tích chọn đáp án đúng)"}
                    </label>
                    {questionType !== "TRUE_FALSE" && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={addOption}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Thêm dòng
                      </Button>
                    )}
                  </div>
                  <div className="space-y-2">
                    {options.map((opt, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        {isChoice && (
                          <input
                            type={
                              questionType === "MULTIPLE_CHOICE"
                                ? "checkbox"
                                : "radio"
                            }
                            name="correct_option"
                            checked={opt.is_correct}
                            onChange={() => toggleCorrect(idx)}
                            className="h-4 w-4 accent-[#1e3a5f]"
                          />
                        )}
                        <span className="w-7 text-center text-xs font-bold text-slate-600">
                          {opt.option_key}
                        </span>
                        <Input
                          value={opt.content_html}
                          onChange={(e) =>
                            setOptions((prev) =>
                              prev.map((o, i) =>
                                i === idx
                                  ? { ...o, content_html: e.target.value }
                                  : o
                              )
                            )
                          }
                          placeholder={
                            questionType === "MATCHING"
                              ? "Vế cột A"
                              : `Nội dung phương án ${opt.option_key}`
                          }
                        />
                        {questionType === "MATCHING" && (
                          <Input
                            value={opt.match_target_text}
                            onChange={(e) =>
                              setOptions((prev) =>
                                prev.map((o, i) =>
                                  i === idx
                                    ? { ...o, match_target_text: e.target.value }
                                    : o
                                )
                              )
                            }
                            placeholder="Vế cột B tương ứng"
                          />
                        )}
                        {options.length > 2 && questionType !== "TRUE_FALSE" && (
                          <button
                            type="button"
                            onClick={() =>
                              setOptions((prev) =>
                                prev.filter((_, i) => i !== idx)
                              )
                            }
                            className="p-1.5 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!isChoice && questionType !== "MATCHING" && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Đáp án chính xác / Đáp án mẫu
                    </label>
                    <textarea
                      rows={2}
                      value={answerKeyText}
                      onChange={(e) => setAnswerKeyText(e.target.value)}
                      placeholder="Nhập đáp án..."
                      className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Thang điểm chấm (Rubric tự luận)
                    </label>
                    <textarea
                      rows={2}
                      value={rubricText}
                      onChange={(e) => setRubricText(e.target.value)}
                      placeholder="VD: Nêu đúng ý 1 (0.5đ), ý 2 (0.5đ)..."
                      className="w-full rounded-lg border border-slate-300 p-2.5 text-sm"
                    />
                  </div>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Giải thích đáp án
                  </label>
                  <Input
                    value={explanationHtml}
                    onChange={(e) => setExplanationHtml(e.target.value)}
                    placeholder="Giải thích ngắn gọn..."
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Nguồn tài liệu / Sách Giáo Lý
                  </label>
                  <Input
                    value={sourceReference}
                    onChange={(e) => setSourceReference(e.target.value)}
                    placeholder="VD: Sách Giáo Lý Công Giáo số 1113"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Ghi chú cho người phê duyệt
                </label>
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ghi chú bổ sung (nếu có)..."
                />
              </div>

              <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-3 text-xs text-slate-700">
                <div className="font-semibold text-blue-900">
                  Xác nhận phân loại trước khi lưu:
                </div>
                <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                  <span>
                    <strong>Ngành:</strong>{" "}
                    {classes.find((c) => c.id === departmentId)?.name ?? "Chưa chọn"}
                  </span>
                  <span>
                    <strong>Lớp:</strong>{" "}
                    {classes.find((c) => c.id === classId)?.name ?? "Chưa chọn"}
                  </span>
                  <span>
                    <strong>Bài học:</strong>{" "}
                    {lessonIds.length > 0
                      ? `${lessonIds.length} bài đã chọn`
                      : "Chưa chọn (bắt buộc)"}
                  </span>
                  <span>
                    <strong>Loại:</strong> {QUESTION_TYPE_LABELS[questionType]}
                  </span>
                  <span>
                    <strong>Mức độ:</strong> {DIFFICULTY_LABELS[difficulty]}
                  </span>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-200 px-6 py-4">
          <Button type="button" variant="outline" onClick={onClose}>
            Hủy
          </Button>
          {editingQuestion?.status !== "APPROVED" && (
            <Button
              type="button"
              variant="secondary"
              disabled={saving}
              onClick={() => submitForm(false)}
            >
              Lưu bản nháp
            </Button>
          )}
          <Button
            type="button"
            disabled={saving}
            onClick={() => submitForm(true)}
          >
            {saving
              ? "Đang xử lý..."
              : editingQuestion?.status === "APPROVED"
                ? "Tạo phiên bản mới & Gửi duyệt"
                : "Lưu & Gửi phê duyệt"}
          </Button>
        </div>
      </div>
    </div>
  );
}

