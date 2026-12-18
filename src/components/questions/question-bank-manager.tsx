"use client";

import React, { useState } from "react";
import type {
  ClassRecord,
  DifficultyLevel,
  LessonRecord,
  QuestionStatus,
  QuestionType,
  SubjectRecord,
  TopicRecord,
} from "@/types/domain";
import type {
  QuestionDetail,
  QuestionListItem,
} from "@/lib/services/question-service";
import {
  DIFFICULTY_LABELS,
  QUESTION_STATUS_META,
  QUESTION_TYPE_LABELS,
} from "@/lib/question-labels";
import { formatContentGroupLabel } from "@/lib/ui/labels";
import {
  filterLessonsByClass,
  filterTopicsByClass,
} from "@/lib/curriculum-filters";
import { getFixedSystemSubjects } from "@/lib/constants/subjects";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { DEFAULT_PAGE_SIZE, Pagination } from "@/components/ui/pagination";
import { QuestionFormModal } from "./question-form-modal";
import { BulkImportPanel } from "./bulk-import-panel";
import { DepartmentClassSelector } from "@/components/shared/department-class-selector";
import { useGlobalNotification } from "@/components/notifications/global-notification-provider";
import { GuidePanel } from "@/components/shared/guide-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";
import {
  Plus,
  Upload,
  Search,
  Send,
  Copy,
  Edit3,
  Archive,
  RotateCcw,
  Eye,
  X,
} from "lucide-react";

interface QuestionBankManagerProps {
  title: string;
  subtitle: string;
  onlyMine?: boolean;
  requireFilterSubmit?: boolean;
  initialItems: QuestionListItem[];
  initialTotal: number;
  classes: ClassRecord[];
  subjects: SubjectRecord[];
  lessons?: LessonRecord[];
  topics?: TopicRecord[];
  canCreate: boolean;
  canEdit: boolean;
  canSubmit: boolean;
  canArchive: boolean;
  canRestore: boolean;
}

export function QuestionBankManager({
  title,
  subtitle,
  onlyMine = false,
  requireFilterSubmit = false,
  initialItems,
  initialTotal,
  classes,
  subjects,
  lessons = [],
  topics = [],
  canCreate,
  canEdit,
  canSubmit,
  canArchive,
  canRestore,
}: QuestionBankManagerProps) {
  const [items, setItems] = useState<QuestionListItem[]>(initialItems);
  const [total, setTotal] = useState<number>(initialTotal);
  const [page, setPage] = useState<number>(1);
  const [search, setSearch] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [classId, setClassId] = useState("");
  const [lessonId, setLessonId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [hasAppliedFilter, setHasAppliedFilter] = useState(!requireFilterSubmit);
  const availableSubjects =
    subjects.length > 0 ? subjects : getFixedSystemSubjects();
  const availableLessons = filterLessonsByClass(
    lessons,
    classId,
    subjectId || undefined
  );
  const availableTopics = classId
    ? filterTopicsByClass(
        topics,
        lessons,
        classId,
        subjectId || undefined,
        lessonId || undefined
      )
    : [];
  const [difficulty, setDifficulty] = useState<DifficultyLevel | "">("");
  const [questionType, setQuestionType] = useState<QuestionType | "">("");
  const [status, setStatus] = useState<QuestionStatus | "">("");
  const [loading, setLoading] = useState(false);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingItem, setEditingItem] = useState<QuestionListItem | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [detail, setDetail] = useState<QuestionDetail | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { notifySuccess, notifyError } = useGlobalNotification();

  async function fetchQuestions(override?: {
    search?: string;
    department_id?: string;
    class_id?: string;
    lesson_id?: string;
    subject_id?: string;
    topic_id?: string;
    difficulty_level?: string;
    question_type?: string;
    status?: string;
    page?: number;
  }) {
    setLoading(true);
    try {
      const targetPage = override?.page ?? 1;
      setPage(targetPage);
      const params = new URLSearchParams();
      params.set("page", String(targetPage));
      params.set("page_size", String(DEFAULT_PAGE_SIZE));
      if (onlyMine) params.set("mine", "true");
      const qSearch = override?.search ?? search;
      const qDept =
        override && "department_id" in override
          ? (override.department_id ?? "")
          : departmentId;
      const qClass =
        override && "class_id" in override ? (override.class_id ?? "") : classId;
      const qLesson =
        override && "lesson_id" in override ? (override.lesson_id ?? "") : lessonId;
      const qSubject =
        override && "subject_id" in override
          ? (override.subject_id ?? "")
          : subjectId;
      const qTopic =
        override && "topic_id" in override ? (override.topic_id ?? "") : topicId;
      const qDiff = override?.difficulty_level ?? difficulty;
      const qType = override?.question_type ?? questionType;
      const qStatus = override?.status ?? status;

      if (qSearch) params.set("search", qSearch);
      if (qDept) params.set("department_id", qDept);
      if (qClass) params.set("class_id", qClass);
      if (qLesson) params.set("lesson_id", qLesson);
      if (qSubject) params.set("subject_id", qSubject);
      if (qTopic) params.set("topic_id", qTopic);
      if (qDiff) params.set("difficulty_level", qDiff);
      if (qType) params.set("question_type", qType);
      if (qStatus) params.set("status", qStatus);

      const res = await fetch(`/api/questions?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items);
        setTotal(data.total);
        setHasAppliedFilter(true);
      }
    } finally {
      setLoading(false);
    }
  }

  async function runAction(
    questionId: string,
    action: "submit" | "duplicate" | "archive" | "restore"
  ) {
    setError(null);
    setMessage(null);
    const res = await fetch(`/api/questions/${questionId}/actions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) {
      const msg = data.error ?? "Thao tác thất bại.";
      setError(msg);
      notifyError({ title: "Thao tác thất bại", message: msg });
    } else {
      const labelMap = {
        submit: "Đã gửi câu hỏi vào hàng chờ phê duyệt.",
        duplicate: "Đã sao chép câu hỏi thành bản nháp mới.",
        archive: "Đã lưu trữ câu hỏi.",
        restore: "Đã khôi phục câu hỏi.",
      };
      const titleMap = {
        submit: "Gửi phê duyệt thành công!",
        duplicate: "Sao chép câu hỏi thành công!",
        archive: "Đã lưu trữ câu hỏi!",
        restore: "Khôi phục câu hỏi thành công!",
      };
      setMessage(labelMap[action]);
      notifySuccess({
        title: titleMap[action],
        message: labelMap[action],
        nextStepText:
          action === "submit"
            ? "Huynh trưởng cấp cao phụ trách lớp này sẽ nhận được yêu cầu phê duyệt."
            : undefined,
      });
      await fetchQuestions();
    }
  }

  async function openDetail(id: string) {
    const res = await fetch(`/api/questions/${id}`);
    if (res.ok) {
      const data = await res.json();
      setDetail(data.question);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-600">{subtitle}</p>
        </div>

        {canCreate && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setShowImportModal(true)}
            >
              <Upload className="h-4 w-4" />
              Import Excel / CSV
            </Button>
            <Button
              onClick={() => {
                setEditingItem(null);
                setShowCreateModal(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Tạo câu hỏi mới
            </Button>
          </div>
        )}
      </div>

      <GuidePanel
        {...(onlyMine ? PAGE_GUIDES.myQuestions : PAGE_GUIDES.questions)}
      />

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {message}
        </div>
      )}

      {/* Filter Bar: Ngành -> Lớp -> Bài học -> Chủ đề (bấm Lọc mới tải danh sách) */}
      <Card>
        <CardContent className="pt-5">
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-6">
            <div className="md:col-span-2 lg:col-span-2">
              <DepartmentClassSelector
                departmentId={departmentId}
                classId={classId}
                onDepartmentChange={(dept) => {
                  setDepartmentId(dept);
                  setClassId("");
                  setLessonId("");
                  setTopicId("");
                }}
                onClassChange={(cls) => {
                  setClassId(cls);
                  setLessonId("");
                  setTopicId("");
                }}
                allClasses={classes}
                mode="filter"
                showLabels={false}
              />
            </div>

            <select
              value={lessonId}
              disabled={!classId}
              onChange={(e) => {
                setLessonId(e.target.value);
                setTopicId("");
              }}
              className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">
                {!classId ? "Chọn Lớp để lọc Bài học" : "Tất cả Bài học của lớp"}
              </option>
              {availableLessons.map((l) => (
                <option key={l.id} value={l.id}>
                  Bài {l.lesson_number}: {l.title}
                </option>
              ))}
            </select>

            <select
              value={topicId}
              disabled={!classId || availableTopics.length === 0}
              onChange={(e) => setTopicId(e.target.value)}
              className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
            >
              <option value="">
                {!classId
                  ? "Chọn Lớp để lọc Chủ đề"
                  : availableTopics.length === 0
                    ? "Lớp này chưa có Chủ đề"
                    : "Tất cả Chủ đề của lớp"}
              </option>
              {availableTopics.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>

            <select
              value={subjectId}
              onChange={(e) => {
                setSubjectId(e.target.value);
                setLessonId("");
                setTopicId("");
              }}
              className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
            >
              <option value="">Tất cả Môn học</option>
              {availableSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && fetchQuestions()}
                placeholder="Tìm mã, nội dung..."
                className="pl-9"
              />
            </div>

            <select
              value={difficulty}
              onChange={(e) =>
                setDifficulty(e.target.value as DifficultyLevel | "")
              }
              className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
            >
              <option value="">Tất cả Độ khó</option>
              {(Object.keys(DIFFICULTY_LABELS) as DifficultyLevel[]).map((k) => (
                <option key={k} value={k}>
                  {DIFFICULTY_LABELS[k]}
                </option>
              ))}
            </select>

            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as QuestionStatus | "")}
              className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
            >
              <option value="">Tất cả Trạng thái</option>
              {(Object.keys(QUESTION_STATUS_META) as QuestionStatus[]).map(
                (k) => (
                  <option key={k} value={k}>
                    {QUESTION_STATUS_META[k].label}
                  </option>
                )
              )}
            </select>

            <select
              value={questionType}
              onChange={(e) =>
                setQuestionType(e.target.value as QuestionType | "")
              }
              className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
            >
              <option value="">Tất cả 9 loại câu hỏi</option>
              {(Object.keys(QUESTION_TYPE_LABELS) as QuestionType[]).map((k) => (
                <option key={k} value={k}>
                  {QUESTION_TYPE_LABELS[k]}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2 lg:col-span-3 lg:justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setDepartmentId("");
                  setClassId("");
                  setLessonId("");
                  setTopicId("");
                  setSubjectId("");
                  setDifficulty("");
                  setQuestionType("");
                  setStatus("");
                  if (requireFilterSubmit) {
                    setItems([]);
                    setTotal(0);
                    setHasAppliedFilter(false);
                  } else {
                    fetchQuestions({
                      search: "",
                      department_id: "",
                      class_id: "",
                      lesson_id: "",
                      topic_id: "",
                      subject_id: "",
                      difficulty_level: "",
                      question_type: "",
                      status: "",
                      page: 1,
                    });
                  }
                }}
              >
                Xóa lọc
              </Button>
              <Button
                type="button"
                disabled={loading}
                onClick={() => fetchQuestions({ page: 1 })}
              >
                <Search className="h-4 w-4" />
                {loading ? "Đang tải..." : "Lọc câu hỏi"}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Questions Table */}
      <Card>
        <CardHeader>
          <CardTitle>
            Danh sách câu hỏi {hasAppliedFilter ? `(${total})` : ""}
          </CardTitle>
        </CardHeader>
        <CardContent>
          {!hasAppliedFilter ? (
            <div className="rounded-xl border border-dashed border-blue-200 bg-blue-50/50 py-12 px-4 text-center">
              <div className="text-sm font-semibold text-blue-900">
                Chọn bộ lọc và nhấn &ldquo;Lọc câu hỏi&rdquo; để xem danh sách
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Thứ tự lọc: <strong>Ngành → Lớp → Bài học → Chủ đề</strong> (chỉ hiển thị bài học &amp; chủ đề của đúng lớp đã chọn). Cách này giúp giảm số lần gọi Google Sheets và tải nhanh hơn.
              </p>
            </div>
          ) : items.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Chưa có câu hỏi nào phù hợp bộ lọc. Hãy tạo câu hỏi đề xuất mới
              hoặc nhập từ Excel.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2.5 pr-3">Mã</th>
                    <th className="py-2.5 pr-3">Nội dung câu hỏi</th>
                    <th className="py-2.5 pr-3">Ngành / Lớp / Bài học</th>
                    <th className="py-2.5 pr-3">Loại &amp; Độ khó</th>
                    <th className="py-2.5 pr-3">Trạng thái duyệt</th>
                    <th className="py-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((q) => {
                    const meta = QUESTION_STATUS_META[q.status];
                    return (
                      <tr key={q.id} className="align-top">
                        <td className="whitespace-nowrap py-3 pr-3 text-xs text-slate-600">
                          <div className="font-medium text-slate-800">
                            {q.code}
                          </div>
                          <div className="mt-1 text-[11px] text-slate-400">
                            Phiên bản {q.current_version?.version_number ?? 1}
                          </div>
                        </td>
                        <td className="max-w-md py-3 pr-3">
                          <div className="line-clamp-2 font-medium text-slate-900">
                            {q.current_version?.stem_html ?? "(Trống)"}
                          </div>
                          <div className="mt-1 text-xs text-slate-500">
                            Người tạo: {q.creator_name}
                            {q.latest_approver_name &&
                              ` • Duyệt gần nhất: ${q.latest_approver_name}`}
                          </div>
                        </td>
                        <td className="py-3 pr-3 text-xs">
                          <div className="font-medium text-slate-800">
                            {q.department_name ? `${q.department_name} • ` : ""}
                            {q.class_name}
                          </div>
                          <div className="text-slate-500">{q.subject_name}</div>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {q.lesson_names && q.lesson_names.length > 0 ? (
                              q.lesson_names.map((ln, idx) => (
                                <span
                                  key={idx}
                                  className="inline-flex rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-800"
                                >
                                  {ln}
                                </span>
                              ))
                            ) : (
                              <span className="inline-flex rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800">
                                Cần gắn bài học
                              </span>
                            )}
                          </div>
                          {q.topic_name && (
                            <div className="mt-0.5 text-[11px] text-[var(--color-primary)]">
                              Chủ đề: {q.topic_name}
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-3 text-xs">
                          <div>{QUESTION_TYPE_LABELS[q.question_type]}</div>
                          <div className="mt-1 flex gap-1">
                            <Badge variant="muted">
                              {DIFFICULTY_LABELS[q.difficulty_level]}
                            </Badge>
                            <Badge variant="navy">
                              {formatContentGroupLabel(q.content_group)}
                            </Badge>
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <Badge variant={meta.variant}>{meta.label}</Badge>
                          {q.has_pending_revision && (
                            <div className="mt-1">
                              <Badge variant="warning">
                                Có bản sửa mới chờ duyệt
                              </Badge>
                            </div>
                          )}
                        </td>
                        <td className="py-3 text-right">
                          <div className="flex flex-wrap justify-end gap-1">
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Xem chi tiết & lịch sử"
                              onClick={() => openDetail(q.id)}
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Button>
                            {canSubmit &&
                              (q.status === "DRAFT" ||
                                q.status === "REVISION_REQUIRED") && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  title="Gửi duyệt"
                                  onClick={() => runAction(q.id, "submit")}
                                >
                                  <Send className="h-3.5 w-3.5" />
                                </Button>
                              )}
                            {canEdit && q.status !== "ARCHIVED" && (
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Chỉnh sửa (tạo phiên bản mới)"
                                onClick={() => {
                                  setEditingItem(q);
                                  setShowCreateModal(true);
                                }}
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {canCreate && (
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Sao chép"
                                onClick={() => runAction(q.id, "duplicate")}
                              >
                                <Copy className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {canArchive && q.status !== "ARCHIVED" && (
                              <Button
                                size="sm"
                                variant="ghost"
                                title="Lưu trữ"
                                onClick={() => runAction(q.id, "archive")}
                              >
                                <Archive className="h-3.5 w-3.5" />
                              </Button>
                            )}
                            {canRestore && q.status === "ARCHIVED" && (
                              <Button
                                size="sm"
                                variant="outline"
                                title="Khôi phục"
                                onClick={() => runAction(q.id, "restore")}
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <Pagination
            page={page}
            pageSize={DEFAULT_PAGE_SIZE}
            total={total}
            disabled={loading}
            onPageChange={(nextPage) => fetchQuestions({ page: nextPage })}
          />
        </CardContent>
      </Card>

      {showCreateModal && (
        <QuestionFormModal
          classes={classes}
          subjects={subjects}
          lessons={lessons}
          topics={topics}
          editingQuestion={editingItem}
          onClose={() => {
            setShowCreateModal(false);
            setEditingItem(null);
          }}
          onSaved={() => {
            setShowCreateModal(false);
            setEditingItem(null);
            setMessage("Đã lưu câu hỏi thành công.");
            fetchQuestions();
          }}
        />
      )}

      {showImportModal && (
        <BulkImportPanel
          onClose={() => setShowImportModal(false)}
          onImported={() => {
            fetchQuestions();
          }}
        />
      )}

      {/* Detail & Version/Approval History Modal */}
      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Chi tiết câu hỏi {detail.code}
                </h3>
                <p className="text-xs text-slate-500">
                  {detail.department_name ? `${detail.department_name} • ` : ""}
                  {detail.class_name} • {detail.subject_name} •{" "}
                  {QUESTION_TYPE_LABELS[detail.question_type]}
                </p>
                {detail.lesson_names && detail.lesson_names.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {detail.lesson_names.map((ln, idx) => (
                      <span
                        key={idx}
                        className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-800"
                      >
                        {ln}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto p-6 text-sm">
              <div>
                <div className="text-xs font-semibold uppercase text-slate-500">
                  Nội dung phiên bản hiện tại (v{detail.current_version?.version_number})
                </div>
                <p className="mt-1.5 font-medium text-slate-900">
                  {detail.current_version?.stem_html}
                </p>
                {detail.options.length > 0 && (
                  <ul className="mt-3 space-y-1.5">
                    {detail.options.map((o) => (
                      <li
                        key={o.id}
                        className={`rounded-lg border px-3 py-2 text-xs ${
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
              </div>

              <div>
                <div className="text-xs font-semibold uppercase text-slate-500">
                  Lịch sử phiên bản ({detail.versions.length})
                </div>
                <div className="mt-2 space-y-2">
                  {detail.versions.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 text-xs"
                    >
                      <div>
                        <span className="font-semibold">v{v.version_number}</span>
                        {v.id === detail.approved_version_id && (
                          <Badge variant="success" className="ml-2">
                            Bản chính thức
                          </Badge>
                        )}
                        <div className="mt-0.5 line-clamp-1 text-slate-600">
                          {v.stem_html}
                        </div>
                      </div>
                      <Badge variant="muted">{v.version_status}</Badge>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold uppercase text-slate-500">
                  Nhật ký phê duyệt ({detail.approvals.length})
                </div>
                {detail.approvals.length === 0 ? (
                  <p className="mt-1 text-xs text-slate-400">
                    Chưa có lịch sử phê duyệt.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {detail.approvals.map((a) => (
                      <div
                        key={a.id}
                        className="rounded-lg border border-slate-200 p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <Badge
                            variant={
                              a.action === "APPROVE"
                                ? "success"
                                : a.action === "REJECT"
                                  ? "danger"
                                  : "warning"
                            }
                          >
                            {a.action} (Bước {a.step_number})
                          </Badge>
                          <span className="text-slate-400">
                            {new Date(a.created_at).toLocaleString("vi-VN")}
                          </span>
                        </div>
                        {a.reason && (
                          <p className="mt-1 text-slate-700">Lý do: {a.reason}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

