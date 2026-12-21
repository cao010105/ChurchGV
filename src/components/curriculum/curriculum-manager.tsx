"use client";

import React, { useState } from "react";
import { Pencil, Trash2, X } from "lucide-react";
import type {
  ClassRecord,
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
import { useGlobalNotification } from "@/components/notifications/global-notification-provider";
import { GuidePanel } from "@/components/shared/guide-panel";
import { HiepThongPresetPanel } from "@/components/curriculum/hiep-thong-preset-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface CurriculumManagerProps {
  initialSchoolYears: SchoolYearRecord[];
  initialTerms?: TermRecord[];
  initialLessons?: LessonRecord[];
  initialTopics?: TopicRecord[];
  classes?: ClassRecord[];
  subjects?: SubjectRecord[];
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export function CurriculumManager({
  initialSchoolYears,
  canCreate,
  canEdit,
  canDelete,
}: CurriculumManagerProps) {
  const [schoolYears, setSchoolYears] = useState(initialSchoolYears);
  const [yearsPage, setYearsPage] = useState(1);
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

  const pagedYears = paginateItems(schoolYears, yearsPage, DEFAULT_PAGE_SIZE);

  async function refresh() {
    const res = await fetch("/api/curriculum");
    if (res.ok) {
      const data = await res.json();
      setSchoolYears(data.schoolYears ?? []);
    }
  }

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

  async function handleSaveYear(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const payload = {
        code: yrCode,
        name: yrName,
        start_date: yrStart,
        end_date: yrEnd,
      };

      const res = await fetch("/api/curriculum", {
        method: editingYearId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingYearId
            ? { entity: "school_year", id: editingYearId, data: payload }
            : { entity: "school_year", data: payload }
        ),
      });
      const json = await res.json();
      if (!res.ok) {
        const msg = json.details?.[0]?.message ?? json.error ?? "Lưu thất bại.";
        setError(msg);
        notifyError({ title: "Không thể lưu năm học", message: msg });
        return;
      }

      const msg = editingYearId
        ? `Đã cập nhật năm học "${yrName}".`
        : `Đã thêm năm học "${yrName}".`;
      setSuccess(msg);
      notifySuccess({ title: "Lưu năm học thành công!", message: msg });
      resetYearForm();
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteYear(y: SchoolYearRecord) {
    const ok = await confirm({
      title: "Xác nhận xóa năm học",
      message: `Bạn có chắc chắn muốn xóa năm học "${y.name}" không?`,
      confirmLabel: "Xóa ngay",
      cancelLabel: "Hủy bỏ",
      variant: "destructive",
    });
    if (!ok) return;

    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const res = await fetch("/api/curriculum", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entity: "school_year", id: y.id }),
      });
      const json = await res.json();
      if (!res.ok) {
        const msg = json.error ?? "Không thể xóa năm học.";
        setError(msg);
        notifyError({ title: "Không thể xóa năm học", message: msg });
        return;
      }
      if (editingYearId === y.id) resetYearForm();
      setSuccess(`Đã xóa năm học "${y.name}".`);
      notifySuccess({
        title: "Đã xóa năm học!",
        message: `Đã xóa năm học "${y.name}".`,
      });
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Chương trình Học &amp; Năm học
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Quản lý Năm học và tra cứu Chương trình chuẩn cố định Giáo Lý Hiệp
          Thông 1 – 12. Việc gắn chương trình cho từng Lớp được thực hiện tại
          mục Ngành &amp; Lớp học.
        </p>
      </div>

      <GuidePanel {...PAGE_GUIDES.curriculum} />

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

      {/* Fixed Read-Only Giáo Lý Hiệp Thông 1-12 Reference */}
      <HiepThongPresetPanel />

      {/* School Year Management */}
      {(canCreate || (editingYearId && canEdit)) && (
        <Card>
          <CardHeader className="flex-row items-center justify-between gap-2 space-y-0">
            <CardTitle>
              {editingYearId ? "Chỉnh sửa Năm học" : "Thêm Năm học mới"}
            </CardTitle>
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
          <CardContent>
            <form onSubmit={handleSaveYear} className="grid gap-3 md:grid-cols-5">
              <Input
                value={yrCode}
                onChange={(e) => setYrCode(e.target.value)}
                placeholder="Mã năm học"
                required
              />
              <Input
                value={yrName}
                onChange={(e) => setYrName(e.target.value)}
                placeholder="Tên năm học"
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
              <Button type="submit" disabled={saving}>
                {editingYearId ? "Lưu thay đổi" : "Lưu Năm học"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Danh sách Năm học ({schoolYears.length})</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100 text-sm">
          {schoolYears.length === 0 ? (
            <p className="py-6 text-center text-slate-500">
              Chưa có năm học nào.
            </p>
          ) : (
            <>
              {pagedYears.items.map((y) => (
                <div
                  key={y.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                >
                  <div>
                    <div className="font-semibold text-slate-900">{y.name}</div>
                    <div className="text-xs text-slate-500">
                      {y.start_date} → {y.end_date}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {y.is_current && <Badge variant="success">Hiện hành</Badge>}
                    {canEdit && (
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => startEditYear(y)}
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
                        onClick={() => handleDeleteYear(y)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Xóa
                      </Button>
                    )}
                  </div>
                </div>
              ))}
              <Pagination
                page={pagedYears.page}
                pageSize={DEFAULT_PAGE_SIZE}
                total={pagedYears.total}
                onPageChange={setYearsPage}
              />
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
