"use client";

import React, { useState } from "react";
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
import { formatContentGroupLabel } from "@/lib/ui/labels";
import { filterLessonsByClass } from "@/lib/curriculum-filters";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface CurriculumManagerProps {
  initialSchoolYears: SchoolYearRecord[];
  initialTerms: TermRecord[];
  initialLessons: LessonRecord[];
  initialTopics: TopicRecord[];
  classes: ClassRecord[];
  subjects: SubjectRecord[];
  canCreate: boolean;
}

export function CurriculumManager({
  initialSchoolYears,
  initialTerms,
  initialLessons,
  initialTopics,
  classes,
  subjects,
  canCreate,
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

  // School Year form
  const [yrCode, setYrCode] = useState("2026-2027");
  const [yrName, setYrName] = useState("Năm học 2026 – 2027");
  const [yrStart, setYrStart] = useState("2026-09-01");
  const [yrEnd, setYrEnd] = useState("2027-05-31");

  // Term form
  const [termYearId, setTermYearId] = useState(initialSchoolYears[0]?.id ?? "");
  const [termName, setTermName] = useState("Học kỳ 1");
  const [termStart, setTermStart] = useState("2026-09-01");
  const [termEnd, setTermEnd] = useState("2027-01-15");

  // Lesson form (Hierarchical Ngành → Lớp)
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

  // Topic form (Hierarchical Ngành → Lớp → Bài học)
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
  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));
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

  async function postEntity(entity: string, data: unknown, okMessage: string) {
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
        setError(json.details?.[0]?.message ?? json.error ?? "Lưu thất bại.");
      } else {
        setSuccess(okMessage);
        await refresh();
      }
    } finally {
      setSaving(false);
    }
  }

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
            onClick={() => setTab(t.id as "years" | "lessons" | "topics")}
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

      {tab === "years" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Năm học ({schoolYears.length})</CardTitle>
              <CardDescription>
                Quản lý năm học hiện tại và lưu trữ năm học cũ.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {canCreate && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    postEntity(
                      "school_year",
                      {
                        code: yrCode,
                        name: yrName,
                        start_date: yrStart,
                        end_date: yrEnd,
                        is_current: true,
                      },
                      "Đã tạo năm học mới."
                    );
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
                    Thêm Năm học
                  </Button>
                </form>
              )}

              <div className="divide-y divide-slate-100 text-sm">
                {pagedYears.items.map((y) => (
                  <div
                    key={y.id}
                    className="flex items-center justify-between py-2.5"
                  >
                    <div>
                      <div className="font-medium text-slate-900">{y.name}</div>
                      <div className="text-xs text-slate-500">
                        {y.start_date} → {y.end_date}
                      </div>
                    </div>
                    {y.is_current && <Badge variant="success">Hiện tại</Badge>}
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
            <CardHeader>
              <CardTitle>Học kỳ ({terms.length})</CardTitle>
              <CardDescription>
                Tạo học kỳ trực thuộc từng năm học.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {canCreate && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    postEntity(
                      "term",
                      {
                        school_year_id: termYearId,
                        name: termName,
                        start_date: termStart,
                        end_date: termEnd,
                      },
                      "Đã tạo học kỳ mới."
                    );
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
                    Thêm Học kỳ
                  </Button>
                </form>
              )}

              <div className="divide-y divide-slate-100 text-sm">
                {pagedTerms.items.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between py-2.5"
                  >
                    <div>
                      <div className="font-medium text-slate-900">{t.name}</div>
                      <div className="text-xs text-slate-500">
                        {t.start_date} → {t.end_date}
                      </div>
                    </div>
                    <Badge variant="muted">{t.status}</Badge>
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
          {canCreate && (
            <Card>
              <CardHeader>
                <CardTitle>Thêm Bài học mới</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    postEntity(
                      "lesson",
                      {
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
                      },
                      `Đã thêm bài học "${lsnTitle}".`
                    ).then(() => {
                      setLsnTitle("");
                      setLsnKeyPoints("");
                      setLsnScripture("");
                    });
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
                    Lưu Bài học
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
                    <div key={l.id} className="py-3">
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
          {canCreate && (
            <Card>
              <CardHeader>
                <CardTitle>Thêm Chủ đề mới</CardTitle>
                <CardDescription>
                  Chủ đề là đơn vị liên kết trực tiếp giữa Ngân hàng câu hỏi và
                  Ma trận đề thi.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    postEntity(
                      "topic",
                      {
                        subject_id: topSubjectId,
                        lesson_id: topLessonId,
                        code: topCode,
                        name: topName,
                        content_group: topGroup,
                        outline_notes: topOutline,
                        memorize_points: topMemorize,
                      },
                      `Đã thêm chủ đề "${topName}".`
                    ).then(() => {
                      setTopCode("");
                      setTopName("");
                      setTopOutline("");
                      setTopMemorize("");
                    });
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
                    Lưu Chủ đề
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
                    <div key={t.id} className="py-3">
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

