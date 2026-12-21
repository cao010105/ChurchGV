"use client";

import React, { useState } from "react";
import { CalendarRange, Pencil, Trash2, X } from "lucide-react";
import type {
  ClassRecord,
  ContentGroup,
  LessonRecord,
  SchoolYearRecord,
  SubjectRecord,
  TermRecord,
  TopicRecord,
} from "@/types/domain";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  DEFAULT_PAGE_SIZE,
  Pagination,
  paginateItems,
} from "@/components/ui/pagination";
import { DepartmentClassSelector } from "@/components/shared/department-class-selector";
import { useGlobalNotification } from "@/components/notifications/global-notification-provider";
import { GuidePanel } from "@/components/shared/guide-panel";
import { HiepThongPresetPanel } from "@/components/curriculum/hiep-thong-preset-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";
import { formatContentGroupLabel } from "@/lib/ui/labels";
import { filterLessonsByClass } from "@/lib/curriculum-filters";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function addDaysIso(isoDate: string, days: number): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function midpointIso(startIso: string, endIso: string): string {
  if (!startIso || !endIso) return startIso;
  const s = Date.parse(`${startIso}T00:00:00Z`);
  const e = Date.parse(`${endIso}T00:00:00Z`);
  if (Number.isNaN(s) || Number.isNaN(e) || e <= s) return startIso;
  const mid = new Date(Math.floor((s + e) / 2));
  const yy = mid.getUTCFullYear();
  const mm = String(mid.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(mid.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

interface CurriculumManagerProps {
  initialSchoolYears: SchoolYearRecord[];
  initialTerms: TermRecord[];
  initialLessons: LessonRecord[];
  initialTopics: TopicRecord[];
  classes: ClassRecord[];
  subjects: SubjectRecord[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export function CurriculumManager({
  initialSchoolYears,
  initialTerms,
  initialLessons,
  initialTopics,
  classes,
  subjects,
  canCreate,
  canEdit,
  canDelete,
}: CurriculumManagerProps) {
  const [tab, setTab] = useState<"years" | "lessons" | "topics">("lessons");
  const [schoolYears, setSchoolYears] = useState(initialSchoolYears);
  const [terms, setTerms] = useState(initialTerms);
  const [lessons, setLessons] = useState(initialLessons);
  const [topics, setTopics] = useState(initialTopics);
  const [yearsPage, setYearsPage] = useState(1);
  const [termsPage, setTermsPage] = useState(1);
  const [lessonsPage, setLessonsPage] = useState(1);
  const [topicsPage, setTopicsPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { notifySuccess, notifyError, confirm } = useGlobalNotification();

  // School Year form + edit state
  const [editingYearId, setEditingYearId] = useState<string | null>(null);
  const [yrCode, setYrCode] = useState("2026-2027");
  const [yrName, setYrName] = useState("Năm học 2026 – 2027");
  const [yrStart, setYrStart] = useState("2026-09-01");
  const [yrEnd, setYrEnd] = useState("2027-05-31");

  // Auto-prompt Term 1 -> Term 2 modal after creating a School Year
  const [promptYear, setPromptYear] = useState<SchoolYearRecord | null>(null);
  const [promptTerm1Start, setPromptTerm1Start] = useState("");
  const [promptTerm1End, setPromptTerm1End] = useState("");
  const [promptError, setPromptError] = useState<string | null>(null);

  // Term form + edit state
  const [editingTermId, setEditingTermId] = useState<string | null>(null);
  const [termYearId, setTermYearId] = useState(initialSchoolYears[0]?.id ?? "");
  const [termName, setTermName] = useState("Học kỳ 1");
  const [termStart, setTermStart] = useState("2026-09-01");
  const [termEnd, setTermEnd] = useState("2027-01-15");

  // Lesson form + edit state (Hierarchical Ngành → Lớp)
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [lsnDeptId, setLsnDeptId] = useState("");
  const [lsnClassId, setLsnClassId] = useState("");
  const [lsnSubjectId, setLsnSubjectId] = useState(subjects[0]?.id ?? "");
  const [lsnChapter, setLsnChapter] = useState("");
  const [lsnNumber, setLsnNumber] = useState("1");
  const [lsnTitle, setLsnTitle] = useState("");
  const [lsnKeyPoints, setLsnKeyPoints] = useState("");
  const [lsnScripture, setLsnScripture] = useState("");
  const [lsnCharacters, setLsnCharacters] = useState("");
  const [lsnEvents, setLsnEvents] = useState("");
  const [lsnObjectives, setLsnObjectives] = useState("");

  // Topic form + edit state (Hierarchical Ngành → Lớp → Bài học)
  const [editingTopicId, setEditingTopicId] = useState<string | null>(null);
  const [topDeptId, setTopDeptId] = useState("");
  const [topClassId, setTopClassId] = useState("");
  const [topSubjectId, setTopSubjectId] = useState(subjects[0]?.id ?? "");
  const [topLessonId, setTopLessonId] = useState("");
  const [topCode, setTopCode] = useState("");
  const [topName, setTopName] = useState("");
  const [topGroup, setTopGroup] = useState<ContentGroup>("DOCTRINE");
  const [topOutline, setTopOutline] = useState("");
  const [topMemorize, setTopMemorize] = useState("");

  const classMap = new Map(classes.map((c) => [c.id, c.name]));
  const classById = new Map(classes.map((c) => [c.id, c]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));
  const yearMap = new Map(schoolYears.map((y) => [y.id, y.name]));
  const lessonById = new Map(lessons.map((l) => [l.id, l]));
  const lessonMap = new Map(lessons.map((l) => [l.id, l.title]));
  const filteredTopicLessons = filterLessonsByClass(
    lessons,
    topClassId,
    topSubjectId
  );

  const pagedYears = paginateItems(schoolYears, yearsPage, DEFAULT_PAGE_SIZE);
  const pagedTerms = paginateItems(terms, termsPage, DEFAULT_PAGE_SIZE);
  const pagedLessons = paginateItems(lessons, lessonsPage, DEFAULT_PAGE_SIZE);
  const pagedTopics = paginateItems(topics, topicsPage, DEFAULT_PAGE_SIZE);

  async function refresh() {
    const res = await fetch("/api/curriculum");
    if (res.ok) {
      const data = await res.json();
      setSchoolYears(data.schoolYears);
      setTerms(data.terms);
      setLessons(data.lessons);
      setTopics(data.topics);
      if (!termYearId && data.schoolYears[0]) {
        setTermYearId(data.schoolYears[0].id);
      }
    }
  }

  async function postEntity<T = unknown>(
    entity: string,
    data: unknown,
    okMessage: string
  ): Promise<{ ok: boolean; json?: T }> {
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const res = await fetch("/api/curriculum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity, data }),
      });
      const json = await res.json();
      if (!res.ok) {
        const msg = json.details?.[0]?.message ?? json.error ?? "Lưu thất bại.";
        setError(msg);
        notifyError({
          title: "Không thể lưu dữ liệu",
          message: msg,
          nextStepText: "Dữ liệu trên biểu mẫu vẫn được giữ nguyên.",
        });
        return { ok: false };
      }
      setSuccess(okMessage);
      if (entity !== "school_year") {
        notifySuccess({
          title: "Lưu thành công!",
          message: okMessage,
          statusText: "Dữ liệu chương trình học đã được lưu vào hệ thống.",
        });
      }
      await refresh();
      return { ok: true, json };
    } finally {
      setSaving(false);
    }
  }

  async function patchEntity(
    entity: string,
    id: string,
    data: unknown,
    okMessage: string
  ): Promise<boolean> {
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const res = await fetch("/api/curriculum", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity, id, data }),
      });
      const json = await res.json();
      if (!res.ok) {
        const msg =
          json.details?.[0]?.message ?? json.error ?? "Cập nhật thất bại.";
        setError(msg);
        notifyError({ title: "Cập nhật thất bại", message: msg });
        return false;
      }
      setSuccess(okMessage);
      notifySuccess({
        title: "Cập nhật thành công!",
        message: okMessage,
        statusText: "Thay đổi đã được lưu vào hệ thống.",
      });
      await refresh();
      return true;
    } finally {
      setSaving(false);
    }
  }

  async function deleteEntity(
    entity: string,
    id: string,
    label: string
  ): Promise<boolean> {
    const ok = await confirm({
      title: "Xác nhận xóa dữ liệu",
      message: `Bạn có chắc chắn muốn xóa ${label} này không? Thao tác này không thể hoàn tác.`,
      confirmLabel: "Xóa ngay",
      cancelLabel: "Hủy bỏ",
      variant: "destructive",
    });
    if (!ok) {
      return false;
    }
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const res = await fetch("/api/curriculum", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity, id }),
      });
      const json = await res.json();
      if (!res.ok) {
        const msg = json.error ?? `Không thể xóa ${label}.`;
        setError(msg);
        notifyError({ title: "Không thể xóa", message: msg });
        window.scrollTo({ top: 0, behavior: "smooth" });
        return false;
      }
      setSuccess(`Đã xóa ${label}.`);
      notifySuccess({
        title: "Đã xóa thành công!",
        message: `Đã xóa ${label} khỏi chương trình học.`,
        statusText: "Dữ liệu đã được cập nhật.",
      });
      await refresh();
      return true;
    } finally {
      setSaving(false);
    }
  }

  // --- Form Reset & Edit Starters ---
  function resetYearForm() {
    setEditingYearId(null);
    setYrCode("2026-2027");
    setYrName("Năm học 2026 – 2027");
    setYrStart("2026-09-01");
    setYrEnd("2027-05-31");
  }

  function startEditYear(y: SchoolYearRecord) {
    setEditingYearId(y.id);
    setYrCode(y.code);
    setYrName(y.name);
    setYrStart(y.start_date);
    setYrEnd(y.end_date);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetTermForm() {
    setEditingTermId(null);
    setTermName("Học kỳ 1");
    setTermStart("2026-09-01");
    setTermEnd("2027-01-15");
  }

  function startEditTerm(t: TermRecord) {
    setEditingTermId(t.id);
    setTermYearId(t.school_year_id);
    setTermName(t.name);
    setTermStart(t.start_date);
    setTermEnd(t.end_date);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetLessonForm() {
    setEditingLessonId(null);
    setLsnChapter("");
    setLsnNumber("1");
    setLsnTitle("");
    setLsnKeyPoints("");
    setLsnScripture("");
    setLsnCharacters("");
    setLsnEvents("");
    setLsnObjectives("");
  }

  function startEditLesson(l: LessonRecord) {
    const cls = classById.get(l.class_id);
    setEditingLessonId(l.id);
    setLsnDeptId(cls?.parent_id ?? "");
    setLsnClassId(l.class_id);
    setLsnSubjectId(l.subject_id);
    setLsnChapter(l.chapter_name);
    setLsnNumber(String(l.lesson_number));
    setLsnTitle(l.title);
    setLsnKeyPoints(l.key_points);
    setLsnScripture(l.scripture_refs);
    setLsnCharacters(l.characters);
    setLsnEvents(l.events);
    setLsnObjectives(l.objectives);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function resetTopicForm() {
    setEditingTopicId(null);
    setTopCode("");
    setTopName("");
    setTopGroup("DOCTRINE");
    setTopOutline("");
    setTopMemorize("");
  }

  function startEditTopic(t: TopicRecord) {
    const lesson = t.lesson_id ? lessonById.get(t.lesson_id) : undefined;
    const cls = lesson ? classById.get(lesson.class_id) : undefined;
    setEditingTopicId(t.id);
    setTopDeptId(cls?.parent_id ?? "");
    setTopClassId(lesson?.class_id ?? "");
    setTopSubjectId(t.subject_id);
    setTopLessonId(t.lesson_id);
    setTopCode(t.code);
    setTopName(t.name);
    setTopGroup(t.content_group);
    setTopOutline(t.outline_notes);
    setTopMemorize(t.memorize_points);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleCreateTermPair(e: React.FormEvent) {
    e.preventDefault();
    if (!promptYear) return;
    setPromptError(null);
    if (promptTerm1Start < promptYear.start_date) {
      setPromptError(
        `Ngày bắt đầu Học kỳ 1 không được trước ngày bắt đầu năm học (${promptYear.start_date}).`
      );
      return;
    }
    if (promptTerm1End < promptTerm1Start) {
      setPromptError("Ngày kết thúc Học kỳ 1 phải sau hoặc bằng ngày bắt đầu.");
      return;
    }
    if (promptTerm1End >= promptYear.end_date) {
      setPromptError(
        `Ngày kết thúc Học kỳ 1 phải trước ngày cuối năm học (${promptYear.end_date}) để Học kỳ 2 nối tiếp.`
      );
      return;
    }

    const res = await postEntity(
      "term_pair",
      {
        school_year_id: promptYear.id,
        term1_name: "Học kỳ 1",
        term2_name: "Học kỳ 2",
        term1_start_date: promptTerm1Start,
        term1_end_date: promptTerm1End,
      },
      `Đã tạo Học kỳ 1 (${promptTerm1Start} → ${promptTerm1End}) và tự động nối tiếp Học kỳ 2 (${addDaysIso(promptTerm1End, 1)} → ${promptYear.end_date}).`
    );
    if (res.ok) {
      setPromptYear(null);
    }
  }

  const promptTerm2Start = addDaysIso(promptTerm1End, 1);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Quản lý Chương trình học
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Quản lý Năm học, Học kỳ, Bài học (Kinh Thánh, nhân vật, sự kiện) và
          Chủ đề liên kết trực tiếp với Ngân hàng câu hỏi &amp; Ma trận đề thi.
        </p>
      </div>

      <GuidePanel {...PAGE_GUIDES.curriculum} />

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {[
          { id: "lessons", label: `Bài học (${lessons.length})` },
          { id: "topics", label: `Chủ đề (${topics.length})` },
          {
            id: "years",
            label: `Năm học & Học kỳ (${schoolYears.length} / ${terms.length})`,
          },
        ].map((t) => (
          <Button
            key={t.id}
            size="sm"
            variant={tab === t.id ? "default" : "outline"}
            onClick={() => setTab(t.id as typeof tab)}
          >
            {t.label}
          </Button>
        ))}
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

      {/* Modal hỏi tạo Học kỳ 1 -> tự động nối tiếp Học kỳ 2 */}
      {promptYear && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <CalendarRange className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Tạo Học kỳ 1 cho {promptYear.name}?
                  </h2>
                  <p className="text-xs text-slate-500">
                    Năm học: {promptYear.start_date} → {promptYear.end_date}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPromptYear(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="mt-3 text-sm text-slate-600">
              Nhập thời gian <strong>Học kỳ 1</strong> bên dưới. Hệ thống sẽ tự
              động tạo <strong>Học kỳ 2</strong> nối tiếp từ ngày tiếp theo cho
              đến ngày cuối cùng của năm học ({promptYear.end_date}).
            </p>

            {promptError && (
              <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800">
                {promptError}
              </div>
            )}

            <form onSubmit={handleCreateTermPair} className="mt-4 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Ngày bắt đầu Học kỳ 1 *
                  </label>
                  <Input
                    type="date"
                    value={promptTerm1Start}
                    min={promptYear.start_date}
                    max={promptYear.end_date}
                    onChange={(e) => setPromptTerm1Start(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Ngày kết thúc Học kỳ 1 *
                  </label>
                  <Input
                    type="date"
                    value={promptTerm1End}
                    min={promptTerm1Start || promptYear.start_date}
                    max={addDaysIso(promptYear.end_date, -1)}
                    onChange={(e) => setPromptTerm1End(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700 space-y-1.5">
                <div className="font-semibold text-slate-900">
                  Xem trước 2 học kỳ sẽ được tạo:
                </div>
                <div className="flex items-center justify-between">
                  <span>• Học kỳ 1:</span>
                  <span className="font-medium text-blue-700">
                    {promptTerm1Start || "—"} → {promptTerm1End || "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span>• Học kỳ 2 (nối tiếp tự động):</span>
                  <span className="font-medium text-emerald-700">
                    {promptTerm2Start || "—"} → {promptYear.end_date}
                  </span>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setPromptYear(null)}
                >
                  Để sau
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? "Đang tạo..." : "Tạo Học kỳ 1 & Học kỳ 2"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {tab === "years" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
              <div>
                <CardTitle>
                  {editingYearId
                    ? "Chỉnh sửa Năm học"
                    : `Năm học (${schoolYears.length})`}
                </CardTitle>
                <CardDescription>
                  Thêm năm học mới sẽ tự động hỏi tạo Học kỳ 1 và nối tiếp Học kỳ 2.
                </CardDescription>
              </div>
              {editingYearId && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={resetYearForm}
                >
                  <X className="h-3.5 w-3.5" />
                  Hủy sửa
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {(canCreate || (editingYearId && canEdit)) && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const payload = {
                      code: yrCode,
                      name: yrName,
                      start_date: yrStart,
                      end_date: yrEnd,
                      is_current: true,
                    };
                    if (editingYearId) {
                      const ok = await patchEntity(
                        "school_year",
                        editingYearId,
                        payload,
                        `Đã cập nhật năm học "${yrName}".`
                      );
                      if (ok) resetYearForm();
                    } else {
                      const res = await postEntity<{ item?: SchoolYearRecord }>(
                        "school_year",
                        payload,
                        `Đã tạo năm học "${yrName}".`
                      );
                      if (res.ok && res.json?.item) {
                        const created = res.json.item;
                        setTermYearId(created.id);
                        setPromptYear(created);
                        setPromptTerm1Start(created.start_date);
                        setPromptTerm1End(
                          midpointIso(created.start_date, created.end_date)
                        );
                        setPromptError(null);
                      }
                    }
                  }}
                  className="grid gap-3 sm:grid-cols-2"
                >
                  <Input
                    value={yrCode}
                    onChange={(e) => setYrCode(e.target.value)}
                    placeholder="2026-2027"
                    required
                  />
                  <Input
                    value={yrName}
                    onChange={(e) => setYrName(e.target.value)}
                    placeholder="Năm học 2026 – 2027"
                    required
                  />
                  <Input
                    type="date"
                    value={yrStart}
                    onChange={(e) => setYrStart(e.target.value)}
                    required
                  />
                  <Input
                    type="date"
                    value={yrEnd}
                    onChange={(e) => setYrEnd(e.target.value)}
                    required
                  />
                  <Button type="submit" disabled={saving} className="sm:col-span-2">
                    {editingYearId ? "Lưu thay đổi Năm học" : "Thêm Năm học"}
                  </Button>
                </form>
              )}

              <div className="divide-y divide-slate-100 text-sm">
                {pagedYears.items.map((y) => (
                  <div
                    key={y.id}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <div className="flex items-center gap-2 font-medium text-slate-900">
                        <span>{y.name}</span>
                        {y.is_current && <Badge variant="success">Hiện tại</Badge>}
                      </div>
                      <div className="text-xs text-slate-500">
                        {y.start_date} → {y.end_date}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {canEdit && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => startEditYear(y)}
                          title="Sửa năm học"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          onClick={() =>
                            deleteEntity("school_year", y.id, `năm học "${y.name}"`)
                          }
                          title="Xóa năm học"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <Pagination
                page={pagedYears.page}
                pageSize={DEFAULT_PAGE_SIZE}
                total={pagedYears.total}
                onPageChange={setYearsPage}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
              <div>
                <CardTitle>
                  {editingTermId
                    ? "Chỉnh sửa Học kỳ"
                    : `Học kỳ (${terms.length})`}
                </CardTitle>
                <CardDescription>
                  Quản lý các học kỳ trực thuộc từng năm học.
                </CardDescription>
              </div>
              {editingTermId && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={resetTermForm}
                >
                  <X className="h-3.5 w-3.5" />
                  Hủy sửa
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              {(canCreate || (editingTermId && canEdit)) && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const payload = {
                      school_year_id: termYearId,
                      name: termName,
                      start_date: termStart,
                      end_date: termEnd,
                    };
                    if (editingTermId) {
                      const ok = await patchEntity(
                        "term",
                        editingTermId,
                        payload,
                        `Đã cập nhật "${termName}".`
                      );
                      if (ok) resetTermForm();
                    } else {
                      await postEntity("term", payload, "Đã tạo học kỳ mới.");
                    }
                  }}
                  className="grid gap-3 sm:grid-cols-2"
                >
                  <select
                    value={termYearId}
                    onChange={(e) => setTermYearId(e.target.value)}
                    required
                    className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="">-- Chọn năm học --</option>
                    {schoolYears.map((y) => (
                      <option key={y.id} value={y.id}>
                        {y.name}
                      </option>
                    ))}
                  </select>
                  <Input
                    value={termName}
                    onChange={(e) => setTermName(e.target.value)}
                    placeholder="Học kỳ 1"
                    required
                  />
                  <Input
                    type="date"
                    value={termStart}
                    onChange={(e) => setTermStart(e.target.value)}
                    required
                  />
                  <Input
                    type="date"
                    value={termEnd}
                    onChange={(e) => setTermEnd(e.target.value)}
                    required
                  />
                  <Button type="submit" disabled={saving} className="sm:col-span-2">
                    {editingTermId ? "Lưu thay đổi Học kỳ" : "Thêm Học kỳ"}
                  </Button>
                </form>
              )}

              <div className="divide-y divide-slate-100 text-sm">
                {pagedTerms.items.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    <div>
                      <div className="font-medium text-slate-900">
                        {t.name}{" "}
                        {yearMap.get(t.school_year_id) && (
                          <span className="text-xs font-normal text-slate-500">
                            ({yearMap.get(t.school_year_id)})
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500">
                        {t.start_date} → {t.end_date}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Badge variant="muted">Đang hoạt động</Badge>
                      {canEdit && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => startEditTerm(t)}
                          title="Sửa học kỳ"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          onClick={() =>
                            deleteEntity("term", t.id, `học kỳ "${t.name}"`)
                          }
                          title="Xóa học kỳ"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <Pagination
                page={pagedTerms.page}
                pageSize={DEFAULT_PAGE_SIZE}
                total={pagedTerms.total}
                onPageChange={setTermsPage}
              />
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "lessons" && (
        <div className="space-y-6">
          <HiepThongPresetPanel
            classes={classes}
            subjects={subjects}
            canCreate={canCreate}
            onSynced={refresh}
          />
          {(canCreate || (editingLessonId && canEdit)) && (
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
                <CardTitle>
                  {editingLessonId ? "Chỉnh sửa Bài học" : "Thêm Bài học mới"}
                </CardTitle>
                {editingLessonId && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={resetLessonForm}
                  >
                    <X className="h-3.5 w-3.5" />
                    Hủy sửa
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const payload = {
                      department_id: lsnDeptId,
                      class_id: lsnClassId,
                      subject_id: lsnSubjectId,
                      chapter_name: lsnChapter,
                      lesson_number: Number(lsnNumber),
                      title: lsnTitle,
                      key_points: lsnKeyPoints,
                      scripture_refs: lsnScripture,
                      characters: lsnCharacters,
                      events: lsnEvents,
                      objectives: lsnObjectives,
                    };
                    if (editingLessonId) {
                      const ok = await patchEntity(
                        "lesson",
                        editingLessonId,
                        payload,
                        `Đã cập nhật bài học "${lsnTitle}".`
                      );
                      if (ok) resetLessonForm();
                    } else {
                      const res = await postEntity(
                        "lesson",
                        payload,
                        `Đã thêm bài học "${lsnTitle}".`
                      );
                      if (res.ok) resetLessonForm();
                    }
                  }}
                  className="grid gap-3 md:grid-cols-3"
                >
                  <div className="md:col-span-2">
                    <DepartmentClassSelector
                      departmentId={lsnDeptId}
                      classId={lsnClassId}
                      onDepartmentChange={setLsnDeptId}
                      onClassChange={setLsnClassId}
                      allClasses={classes}
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--color-text-primary)]">
                      Môn học *
                    </label>
                    <select
                      value={lsnSubjectId}
                      onChange={(e) => setLsnSubjectId(e.target.value)}
                      className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
                    >
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <Input
                    value={lsnChapter}
                    onChange={(e) => setLsnChapter(e.target.value)}
                    placeholder="Tên chương (VD: Phần I - Bí tích)"
                  />
                  <Input
                    type="number"
                    min={1}
                    value={lsnNumber}
                    onChange={(e) => setLsnNumber(e.target.value)}
                    placeholder="Số bài"
                    required
                  />
                  <Input
                    value={lsnTitle}
                    onChange={(e) => setLsnTitle(e.target.value)}
                    placeholder="Tên bài học *"
                    required
                    className="md:col-span-2"
                  />
                  <Input
                    value={lsnScripture}
                    onChange={(e) => setLsnScripture(e.target.value)}
                    placeholder="Câu Kinh Thánh liên quan (VD: Mt 28,19)"
                  />
                  <Input
                    value={lsnCharacters}
                    onChange={(e) => setLsnCharacters(e.target.value)}
                    placeholder="Nhân vật (VD: Môsê, Thánh Phêrô)"
                  />
                  <Input
                    value={lsnEvents}
                    onChange={(e) => setLsnEvents(e.target.value)}
                    placeholder="Sự kiện trọng tâm"
                  />
                  <Input
                    value={lsnKeyPoints}
                    onChange={(e) => setLsnKeyPoints(e.target.value)}
                    placeholder="Nội dung trọng tâm bài học"
                    className="md:col-span-2"
                  />
                  <Input
                    value={lsnObjectives}
                    onChange={(e) => setLsnObjectives(e.target.value)}
                    placeholder="Mục tiêu bài học"
                  />
                  <Button type="submit" disabled={saving}>
                    {editingLessonId ? "Lưu thay đổi Bài học" : "Lưu Bài học"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Danh sách Bài học ({lessons.length})</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-slate-100 text-sm">
              {lessons.length === 0 ? (
                <p className="py-6 text-center text-slate-500">
                  Chưa có bài học nào.
                </p>
              ) : (
                <>
                  {pagedLessons.items.map((l) => (
                    <div
                      key={l.id}
                      className="flex items-start justify-between gap-3 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="navy">Bài {l.lesson_number}</Badge>
                          <span className="font-semibold text-slate-900">
                            {l.title}
                          </span>
                          <span className="text-xs text-slate-500">
                            ({classMap.get(l.class_id)} • {subjectMap.get(l.subject_id)})
                          </span>
                        </div>
                        {l.key_points && (
                          <p className="mt-1 text-xs text-slate-600">
                            <strong>Trọng tâm:</strong> {l.key_points}
                          </p>
                        )}
                        {l.scripture_refs && (
                          <p className="mt-0.5 text-xs text-slate-500">
                            <strong>Kinh Thánh:</strong> {l.scripture_refs}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {canEdit && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => startEditLesson(l)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Sửa
                          </Button>
                        )}
                        {canDelete && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            onClick={async () => {
                              const ok = await deleteEntity(
                                "lesson",
                                l.id,
                                `bài học "${l.title}"`
                              );
                              if (ok && editingLessonId === l.id) {
                                resetLessonForm();
                              }
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Xóa
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                  <Pagination
                    page={pagedLessons.page}
                    pageSize={DEFAULT_PAGE_SIZE}
                    total={pagedLessons.total}
                    onPageChange={setLessonsPage}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {tab === "topics" && (
        <div className="space-y-6">
          <HiepThongPresetPanel
            classes={classes}
            subjects={subjects}
            canCreate={canCreate}
            onSynced={refresh}
          />
          {(canCreate || (editingTopicId && canEdit)) && (
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
                <div>
                  <CardTitle>
                    {editingTopicId ? "Chỉnh sửa Chủ đề" : "Thêm Chủ đề mới"}
                  </CardTitle>
                  <CardDescription>
                    Chủ đề là đơn vị liên kết trực tiếp giữa Ngân hàng câu hỏi và
                    Ma trận đề thi.
                  </CardDescription>
                </div>
                {editingTopicId && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={resetTopicForm}
                  >
                    <X className="h-3.5 w-3.5" />
                    Hủy sửa
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const payload = {
                      subject_id: topSubjectId,
                      lesson_id: topLessonId,
                      code: topCode,
                      name: topName,
                      content_group: topGroup,
                      outline_notes: topOutline,
                      memorize_points: topMemorize,
                    };
                    if (editingTopicId) {
                      const ok = await patchEntity(
                        "topic",
                        editingTopicId,
                        payload,
                        `Đã cập nhật chủ đề "${topName}".`
                      );
                      if (ok) resetTopicForm();
                    } else {
                      const res = await postEntity(
                        "topic",
                        payload,
                        `Đã thêm chủ đề "${topName}".`
                      );
                      if (res.ok) resetTopicForm();
                    }
                  }}
                  className="grid gap-3 md:grid-cols-3"
                >
                  <div className="md:col-span-3">
                    <DepartmentClassSelector
                      departmentId={topDeptId}
                      classId={topClassId}
                      onDepartmentChange={(d) => {
                        setTopDeptId(d);
                        setTopClassId("");
                        setTopLessonId("");
                      }}
                      onClassChange={(c) => {
                        setTopClassId(c);
                        setTopLessonId("");
                      }}
                      allClasses={classes}
                      required
                    />
                  </div>
                  <select
                    value={topSubjectId}
                    onChange={(e) => {
                      setTopSubjectId(e.target.value);
                      setTopLessonId("");
                    }}
                    className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <select
                    value={topLessonId}
                    onChange={(e) => setTopLessonId(e.target.value)}
                    disabled={!topClassId || filteredTopicLessons.length === 0}
                    required
                    className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                  >
                    <option value="">
                      {!topClassId
                        ? "-- Vui lòng chọn lớp trước --"
                        : filteredTopicLessons.length === 0
                          ? "-- Lớp này chưa có bài học --"
                          : "-- Chọn Bài học của lớp --"}
                    </option>
                    {filteredTopicLessons.map((l) => (
                      <option key={l.id} value={l.id}>
                        Bài {l.lesson_number}: {l.title}
                      </option>
                    ))}
                  </select>
                  <select
                    value={topGroup}
                    onChange={(e) => setTopGroup(e.target.value as ContentGroup)}
                    className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="DOCTRINE">Giáo lý</option>
                    <option value="BIBLE">Kinh Thánh</option>
                    <option value="THEOLOGY">Thần học</option>
                    <option value="GENERAL">Kiến thức chung</option>
                  </select>
                  <Input
                    value={topCode}
                    onChange={(e) => setTopCode(e.target.value)}
                    placeholder="Mã chủ đề (VD: CD_BI_TICH) *"
                    required
                  />
                  <Input
                    value={topName}
                    onChange={(e) => setTopName(e.target.value)}
                    placeholder="Tên chủ đề *"
                    required
                    className="md:col-span-2"
                  />
                  <Input
                    value={topOutline}
                    onChange={(e) => setTopOutline(e.target.value)}
                    placeholder="Nội dung cần học (đề cương)"
                    className="md:col-span-2"
                  />
                  <Input
                    value={topMemorize}
                    onChange={(e) => setTopMemorize(e.target.value)}
                    placeholder="Nội dung cần ghi nhớ"
                  />
                  <Button type="submit" disabled={saving}>
                    {editingTopicId ? "Lưu thay đổi Chủ đề" : "Lưu Chủ đề"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Danh sách Chủ đề ({topics.length})</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-slate-100 text-sm">
              {topics.length === 0 ? (
                <p className="py-6 text-center text-slate-500">
                  Chưa có chủ đề nào.
                </p>
              ) : (
                <>
                  {pagedTopics.items.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-start justify-between gap-3 py-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-slate-900">
                            {t.name}
                          </span>
                          <Badge variant="navy">
                            {formatContentGroupLabel(t.content_group)}
                          </Badge>
                          <span className="text-xs text-slate-500">
                            {t.lesson_id && lessonById.get(t.lesson_id)
                              ? `${classMap.get(lessonById.get(t.lesson_id)!.class_id) ?? ""} • `
                              : ""}
                            {subjectMap.get(t.subject_id)}
                            {t.lesson_id && ` • ${lessonMap.get(t.lesson_id) ?? ""}`}
                          </span>
                        </div>
                        {t.memorize_points && (
                          <p className="mt-1 text-xs text-slate-600">
                            <strong>Ghi nhớ:</strong> {t.memorize_points}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {canEdit && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => startEditTopic(t)}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Sửa
                          </Button>
                        )}
                        {canDelete && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            onClick={async () => {
                              const ok = await deleteEntity(
                                "topic",
                                t.id,
                                `chủ đề "${t.name}"`
                              );
                              if (ok && editingTopicId === t.id) {
                                resetTopicForm();
                              }
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Xóa
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                  <Pagination
                    page={pagedTopics.page}
                    pageSize={DEFAULT_PAGE_SIZE}
                    total={pagedTopics.total}
                    onPageChange={setTopicsPage}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
