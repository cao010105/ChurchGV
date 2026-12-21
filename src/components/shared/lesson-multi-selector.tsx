"use client";

import React, { useMemo, useState } from "react";
import type { LessonRecord } from "@/types/domain";
import { CheckSquare, Lock, Search, Square, X } from "lucide-react";

export interface LessonStatBadge {
  total: number;
  approved: number;
  mcq?: number;
  essay?: number;
}

interface LessonMultiSelectorProps {
  classId: string;
  lessons: LessonRecord[];
  selectedLessonIds: string[];
  onChange: (nextIds: string[]) => void;
  label?: string;
  required?: boolean;
  statsByLessonId?: Record<string, LessonStatBadge>;
  emptyMessage?: string;
  maxHeightClass?: string;
}

export function LessonMultiSelector({
  classId,
  lessons,
  selectedLessonIds,
  onChange,
  label = "Bài học áp dụng",
  required = false,
  statsByLessonId,
  emptyMessage = "Lớp này hiện chưa có bài học nào đang hoạt động. Vui lòng thêm bài học trong mục Chương trình học.",
  maxHeightClass = "max-h-52",
}: LessonMultiSelectorProps) {
  const [query, setQuery] = useState("");

  const activeLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.status === "ACTIVE")
        .sort((a, b) => a.lesson_number - b.lesson_number),
    [lessons]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return activeLessons;
    return activeLessons.filter(
      (l) =>
        `bài ${l.lesson_number}`.includes(q) ||
        l.title.toLowerCase().includes(q) ||
        (l.chapter_name ?? "").toLowerCase().includes(q)
    );
  }, [activeLessons, query]);

  const selectedSet = useMemo(() => new Set(selectedLessonIds), [selectedLessonIds]);

  const selectedRecords = useMemo(
    () => activeLessons.filter((l) => selectedSet.has(l.id)),
    [activeLessons, selectedSet]
  );

  function toggle(id: string) {
    if (selectedSet.has(id)) {
      onChange(selectedLessonIds.filter((x) => x !== id));
    } else {
      onChange([...selectedLessonIds, id]);
    }
  }

  function selectAll() {
    onChange(activeLessons.map((l) => l.id));
  }

  function clearAll() {
    onChange([]);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-xs font-medium text-slate-700">
          {label}
          {required && <span className="ml-0.5 text-rose-600">*</span>}
          {classId && (
            <span className="ml-2 text-[11px] font-normal text-slate-500">
              (Đã chọn {selectedRecords.length}/{activeLessons.length} bài)
            </span>
          )}
        </label>
        {classId && activeLessons.length > 0 && (
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={selectAll}
              className="font-medium text-blue-700 hover:underline"
            >
              Chọn tất cả
            </button>
            <span className="text-slate-300">|</span>
            <button
              type="button"
              onClick={clearAll}
              className="font-medium text-slate-500 hover:text-slate-800 hover:underline"
            >
              Bỏ chọn
            </button>
          </div>
        )}
      </div>

      {!classId ? (
        <div className="flex items-center gap-2 rounded-lg border border-dashed border-slate-300 bg-slate-100 px-3 py-2.5 text-xs text-slate-500">
          <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span>
            Đã khóa — Vui lòng chọn Ngành và Lớp trước để hiển thị đúng bài học Hiệp Thông của lớp đó.
          </span>
        </div>
      ) : activeLessons.length === 0 ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
          {emptyMessage}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2">
            <Search className="h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm nhanh theo số bài hoặc tên bài học..."
              className="w-full bg-transparent text-xs text-slate-800 outline-none placeholder:text-slate-400"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className={`divide-y divide-slate-100 overflow-y-auto ${maxHeightClass}`}>
            {filtered.length === 0 ? (
              <div className="px-3 py-3 text-center text-xs text-slate-400">
                Không tìm thấy bài học phù hợp với từ khóa &ldquo;{query}&rdquo;.
              </div>
            ) : (
              filtered.map((lesson) => {
                const checked = selectedSet.has(lesson.id);
                const stats = statsByLessonId?.[lesson.id];
                return (
                  <button
                    key={lesson.id}
                    type="button"
                    onClick={() => toggle(lesson.id)}
                    className={`flex w-full items-start justify-between gap-2 px-3 py-2 text-left text-xs transition-colors ${
                      checked
                        ? "bg-blue-50/70 text-blue-950"
                        : "hover:bg-slate-50 text-slate-700"
                    }`}
                  >
                    <div className="flex items-start gap-2">
                      {checked ? (
                        <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                      ) : (
                        <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />
                      )}
                      <div>
                        <div className="font-medium">
                          Bài {lesson.lesson_number}: {lesson.title}
                        </div>
                        {lesson.chapter_name && (
                          <div className="text-[11px] text-slate-500">
                            {lesson.chapter_name}
                          </div>
                        )}
                      </div>
                    </div>
                    {stats && (
                      <div className="flex shrink-0 flex-wrap items-center gap-1 text-[11px]">
                        <span
                          className={`rounded-full px-2 py-0.5 font-semibold ${
                            stats.approved > 0
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {stats.approved} đã duyệt
                        </span>
                        {stats.total > stats.approved && (
                          <span className="rounded-full bg-slate-100 px-1.5 py-0.5 text-slate-500">
                            /{stats.total} tổng
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {selectedRecords.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedRecords.map((l) => (
            <span
              key={l.id}
              className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-800"
            >
              Bài {l.lesson_number}: {l.title}
              <button
                type="button"
                onClick={() => toggle(l.id)}
                className="rounded-full p-0.5 hover:bg-blue-100"
                aria-label={`Bỏ chọn Bài ${l.lesson_number}`}
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

