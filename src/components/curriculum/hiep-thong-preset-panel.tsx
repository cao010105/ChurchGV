"use client";

import React, { useMemo, useState } from "react";
import {
  getHiepThongLevel,
  HIEP_THONG_LEVELS,
} from "@/lib/constants/hiep-thong-curriculum";
import { getFixedSystemSubjects } from "@/lib/constants/subjects";
import type { ClassRecord, SubjectRecord } from "@/types/domain";
import { DepartmentClassSelector } from "@/components/shared/department-class-selector";
import { useGlobalNotification } from "@/components/notifications/global-notification-provider";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { BookMarked, CheckCircle2, Lock } from "lucide-react";

interface HiepThongPresetPanelProps {
  classes: ClassRecord[];
  subjects: SubjectRecord[];
  canCreate: boolean;
  onSynced: () => Promise<void>;
}

export function HiepThongPresetPanel({
  classes,
  subjects,
  canCreate,
  onSynced,
}: HiepThongPresetPanelProps) {
  const [selectedLevel, setSelectedLevel] = useState<number>(1);
  const [deptId, setDeptId] = useState("");
  const [classId, setClassId] = useState("");
  const availableSubjects =
    subjects.length > 0 ? subjects : getFixedSystemSubjects();
  const [subjectId, setSubjectId] = useState(
    availableSubjects[0]?.id ?? "sub_giao_ly"
  );
  const [syncing, setSyncing] = useState(false);
  const { notifySuccess, notifyError } = useGlobalNotification();

  const levelSpec = useMemo(
    () => getHiepThongLevel(selectedLevel) ?? HIEP_THONG_LEVELS[0],
    [selectedLevel]
  );

  async function handleSync() {
    if (!deptId || !classId) {
      notifyError({
        title: "Chưa chọn Ngành & Lớp",
        message: "Vui lòng chọn đầy đủ Ngành và Lớp trước khi áp dụng bộ bài học Hiệp Thông.",
      });
      return;
    }
    setSyncing(true);
    try {
      const res = await fetch("/api/curriculum", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "sync_hiep_thong",
          data: {
            department_id: deptId,
            class_id: classId,
            subject_id: subjectId,
            level: selectedLevel,
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notifyError({
          title: "Không thể đồng bộ chương trình",
          message: json.error ?? "Đã xảy ra lỗi khi đồng bộ.",
        });
        return;
      }
      await onSynced();
      notifySuccess({
        title: `Đã áp dụng ${json.levelName}!`,
        message: `Đã đồng bộ ${json.lessonsCreated} bài học và ${json.topicsCreated} chủ đề chuẩn từ sách Giáo Lý Hiệp Thông ${selectedLevel} vào lớp đã chọn.`,
        details: [
          { label: "Bộ sách", value: json.levelName },
          { label: "Tổng số bài trong cấp", value: `${json.totalInLevel} Gặp gỡ` },
          { label: "Bài học mới thêm", value: `${json.lessonsCreated}` },
          { label: "Chủ đề mới thêm", value: `${json.topicsCreated}` },
        ],
      });
    } finally {
      setSyncing(false);
    }
  }

  return (
    <Card className="border-blue-200 bg-blue-50/30">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex items-start gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
              <BookMarked className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                Chương trình Chuẩn Cố định: Giáo Lý Hiệp Thông 1 – 12
                <Badge variant="navy" className="gap-1">
                  <Lock className="h-3 w-3" /> Chuẩn TGP Sài Gòn
                </Badge>
              </CardTitle>
              <CardDescription className="text-xs">
                Danh mục Bài học &amp; Chủ đề cố định chính xác theo bộ sách Giáo
                Lý Hiệp Thông (HT 1 đến HT 12). Chọn cấp học và áp dụng vào Lớp
                chỉ bằng 1 lần nhấn.
              </CardDescription>
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Level selector pills HT 1 .. HT 12 */}
        <div className="flex flex-wrap gap-1.5">
          {HIEP_THONG_LEVELS.map((lv) => (
            <button
              key={lv.level}
              type="button"
              onClick={() => setSelectedLevel(lv.level)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedLevel === lv.level
                  ? "bg-blue-700 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Hiệp Thông {lv.level} ({lv.lessons.length})
            </button>
          ))}
        </div>

        {/* Apply to Class & Subject */}
        {canCreate && (
          <div className="grid gap-3 rounded-xl border border-blue-200/80 bg-white p-4 md:grid-cols-4">
            <div className="md:col-span-2">
              <DepartmentClassSelector
                departmentId={deptId}
                classId={classId}
                onDepartmentChange={(d) => {
                  setDeptId(d);
                  setClassId("");
                }}
                onClassChange={setClassId}
                allClasses={classes}
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Môn học *
              </label>
              <select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
              >
                {availableSubjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <Button
                type="button"
                disabled={syncing || !classId}
                onClick={handleSync}
                className="w-full"
              >
                <CheckCircle2 className="h-4 w-4" />
                {syncing
                  ? "Đang đồng bộ..."
                  : `Áp dụng Hiệp Thông ${selectedLevel}`}
              </Button>
            </div>
          </div>
        )}

        {/* Fixed Lesson & Topic Preview List */}
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5 text-xs">
            <span className="font-semibold text-slate-800">
              {levelSpec.name} — {levelSpec.lessons.length} Gặp gỡ (Bài học &amp; Chủ đề cố định)
            </span>
            <span className="text-slate-500">
              Gợi ý lớp: {levelSpec.suggestedClassNames.join(" / ")}
            </span>
          </div>
          <div className="max-h-60 divide-y divide-slate-100 overflow-y-auto">
            {levelSpec.lessons.map((item) => (
              <div
                key={item.code}
                className="flex items-center justify-between gap-3 px-4 py-2 text-xs"
              >
                <span className="font-medium text-slate-800">{item.title}</span>
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                  Chủ đề cố định
                </span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

