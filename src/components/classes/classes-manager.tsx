"use client";

import React, { useState } from "react";
import type { ClassRecord, RecordStatus } from "@/types/domain";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useGlobalNotification } from "@/components/notifications/global-notification-provider";
import { buildClassCreatedNotification } from "@/components/notifications/notification-queue";
import { GuidePanel } from "@/components/shared/guide-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";
import { HIEP_THONG_LEVELS } from "@/lib/constants/hiep-thong-curriculum";
import { getFixedSystemSubjects } from "@/lib/constants/subjects";
import { formatStatusLabel } from "@/lib/ui/labels";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Plus, Layers, FolderTree, Archive, EyeOff, RotateCcw } from "lucide-react";

interface ClassesManagerProps {
  initialClasses: ClassRecord[];
  canCreate: boolean;
  canEdit: boolean;
}

export function ClassesManager({
  initialClasses,
  canCreate,
  canEdit,
}: ClassesManagerProps) {
  const [items, setItems] = useState<ClassRecord[]>(initialClasses);
  const [nodeType, setNodeType] = useState<"CLASS" | "SECTOR">("CLASS");
  const [parentId, setParentId] = useState<string>(
    initialClasses.find((c) => c.node_type === "SECTOR")?.id ?? ""
  );
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [curriculumLevel, setCurriculumLevel] = useState<string>("");
  const fixedSubjects = getFixedSystemSubjects();
  const [curriculumSubjectId, setCurriculumSubjectId] = useState<string>(
    fixedSubjects[0]?.id ?? "sub_giao_ly"
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const { notify, notifyError, notifySuccess } = useGlobalNotification();

  const sectors = items.filter((c) => c.node_type === "SECTOR");

  async function refresh() {
    const res = await fetch("/api/classes");
    if (res.ok) {
      const data = await res.json();
      setItems(data.classes);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const res = await fetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          name,
          node_type: nodeType,
          parent_id: nodeType === "CLASS" ? parentId : "",
          description,
          curriculum_level:
            nodeType === "CLASS" && curriculumLevel
              ? Number(curriculumLevel)
              : undefined,
          curriculum_subject_id:
            nodeType === "CLASS" && curriculumLevel
              ? curriculumSubjectId
              : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error ?? "Không thể tạo ngành/lớp.";
        setError(msg);
        notifyError({
          title: "Không thể thêm Ngành / Lớp",
          message: msg,
          nextStepText: "Dữ liệu bạn đã nhập vẫn được giữ nguyên. Vui lòng kiểm tra lại và thử lại.",
        });
      } else {
        const deptName =
          nodeType === "CLASS"
            ? items.find((c) => c.id === parentId)?.name
            : undefined;
        setCode("");
        setName("");
        setDescription("");
        setCurriculumLevel("");
        const syncedMsg = data.syncedCurriculum
          ? ` Đã tự động gắn ${data.syncedCurriculum.levelName} (${data.syncedCurriculum.lessonsCreated} bài học & chủ đề).`
          : "";
        setSuccess(
          (nodeType === "SECTOR"
            ? `Đã tạo ngành "${data.class.name}" thành công.`
            : `Đã tạo lớp "${data.class.name}" thành công.`) + syncedMsg
        );
        notify(
          buildClassCreatedNotification({
            isSector: nodeType === "SECTOR",
            className: data.class.name,
            classCode: data.class.code,
            departmentName: deptName,
            createdAt: data.class.created_at,
          })
        );
        await refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleStatusChange(id: string, status: RecordStatus) {
    setError(null);
    setSuccess(null);
    const res = await fetch(`/api/classes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!res.ok) {
      const msg = data.error ?? "Không thể cập nhật trạng thái.";
      setError(msg);
      notifyError({ title: "Cập nhật trạng thái thất bại", message: msg });
    } else {
      setSuccess("Đã cập nhật trạng thái.");
      notifySuccess({
        title: "Cập nhật trạng thái thành công!",
        message: "Trạng thái hoạt động của ngành/lớp đã được lưu vào hệ thống.",
        autoCloseMs: 3000,
      });
      await refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Quản lý Ngành &amp; Lớp học
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Tổ chức theo cơ cấu 2 tầng: <strong>Ngành</strong> (Chiên, Ấu, Thiếu,
          Nghĩa, Hiệp - Dự trưởng) → <strong>Lớp</strong> (Khai tâm 1, Khai tâm
          2, Thêm sức 1, Thêm sức 2...).
        </p>
      </div>

      <GuidePanel {...PAGE_GUIDES.classes} />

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

      {canCreate && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Plus className="h-4 w-4" />
              Thêm Ngành hoặc Lớp mới
            </CardTitle>
            <CardDescription>
              Chọn loại &ldquo;Lớp học&rdquo; để tạo lớp thuộc một Ngành, hoặc
              &ldquo;Ngành&rdquo; để thêm ngành mới.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Loại mục
                </label>
                <select
                  value={nodeType}
                  onChange={(e) =>
                    setNodeType(e.target.value as "CLASS" | "SECTOR")
                  }
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="CLASS">Lớp học (thuộc Ngành)</option>
                  <option value="SECTOR">Ngành mới</option>
                </select>
              </div>

              {nodeType === "CLASS" && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Thuộc Ngành
                  </label>
                  <select
                    value={parentId}
                    onChange={(e) => setParentId(e.target.value)}
                    required
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="">-- Chọn Ngành --</option>
                    {sectors.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.code})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Mã (không dấu)
                </label>
                <Input
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={nodeType === "CLASS" ? "VD: THEM_SUC_1" : "VD: DU_TRUONG"}
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Tên hiển thị
                </label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={nodeType === "CLASS" ? "VD: Thêm sức 1" : "VD: Ngành Dự trưởng"}
                  required
                />
              </div>

              {nodeType === "CLASS" && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Chương trình học (Giáo Lý Hiệp Thông)
                    </label>
                    <select
                      value={curriculumLevel}
                      onChange={(e) => setCurriculumLevel(e.target.value)}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="">-- Chưa chọn chương trình --</option>
                      {HIEP_THONG_LEVELS.map((lv) => (
                        <option key={lv.level} value={String(lv.level)}>
                          {lv.name} ({lv.lessons.length} Gặp gỡ)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Môn học áp dụng
                    </label>
                    <select
                      value={curriculumSubjectId}
                      onChange={(e) => setCurriculumSubjectId(e.target.value)}
                      disabled={!curriculumLevel}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400"
                    >
                      {fixedSubjects.map((sub) => (
                        <option key={sub.id} value={sub.id}>
                          {sub.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              <div className="md:col-span-2 lg:col-span-3">
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Mô tả
                </label>
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Ghi chú chương trình hoặc đặc điểm lớp..."
                />
              </div>

              <div className="flex items-end">
                <Button type="submit" disabled={loading} className="w-full">
                  {loading ? "Đang lưu..." : "Tạo mới"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Hierarchy Tree View */}
      <div className="space-y-4">
        {sectors.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-slate-500">
              Chưa có Ngành nào được khởi tạo.
            </CardContent>
          </Card>
        ) : (
          sectors.map((sector) => {
            const childClasses = items.filter(
              (c) => c.node_type === "CLASS" && c.parent_id === sector.id
            );
            return (
              <Card key={sector.id}>
                <CardHeader className="flex-row items-center justify-between space-y-0">
                  <div className="flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1e3a5f]/10 text-[#1e3a5f]">
                      <Layers className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <CardTitle>{sector.name}</CardTitle>
                        <Badge
                          variant={
                            sector.status === "ACTIVE"
                              ? "success"
                              : sector.status === "HIDDEN"
                                ? "warning"
                                : "muted"
                          }
                        >
                          {formatStatusLabel(sector.status)}
                        </Badge>
                      </div>
                      {sector.description && (
                        <CardDescription>{sector.description}</CardDescription>
                      )}
                    </div>
                  </div>
                  <span className="text-xs font-medium text-slate-500">
                    {childClasses.length} lớp
                  </span>
                </CardHeader>
                <CardContent>
                  {childClasses.length === 0 ? (
                    <div className="flex items-center gap-2 rounded-lg border border-dashed border-slate-200 p-4 text-sm text-slate-500">
                      <FolderTree className="h-4 w-4" />
                      <span>
                        Chưa có lớp nào trong ngành này. Admin có thể thêm lớp
                        (VD: Khai tâm 1, Thêm sức 1...) ở biểu mẫu phía trên.
                      </span>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {childClasses.map((cls) => (
                        <div
                          key={cls.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-3"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-slate-900">
                                {cls.name}
                              </span>
                              <Badge
                                variant={
                                  cls.status === "ACTIVE"
                                    ? "success"
                                    : cls.status === "HIDDEN"
                                      ? "warning"
                                      : "muted"
                                }
                              >
                                {formatStatusLabel(cls.status)}
                              </Badge>
                            </div>
                            {cls.description && (
                              <p className="mt-0.5 text-xs text-slate-500">
                                {cls.description}
                              </p>
                            )}
                          </div>
                          {canEdit && (
                            <div className="flex items-center gap-2">
                              {cls.status !== "ACTIVE" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    handleStatusChange(cls.id, "ACTIVE")
                                  }
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  Kích hoạt
                                </Button>
                              )}
                              {cls.status === "ACTIVE" && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    handleStatusChange(cls.id, "HIDDEN")
                                  }
                                >
                                  <EyeOff className="h-3.5 w-3.5" />
                                  Ẩn
                                </Button>
                              )}
                              {cls.status !== "ARCHIVED" && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() =>
                                    handleStatusChange(cls.id, "ARCHIVED")
                                  }
                                >
                                  <Archive className="h-3.5 w-3.5" />
                                  Lưu trữ
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}

