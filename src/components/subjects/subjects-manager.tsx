"use client";

import React, { useState } from "react";
import type {
  ClassRecord,
  ContentGroup,
  RecordStatus,
  SubjectRecord,
} from "@/types/domain";
import { safeJsonParse } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useGlobalNotification } from "@/components/notifications/global-notification-provider";
import { GuidePanel } from "@/components/shared/guide-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Plus } from "lucide-react";
import { formatContentGroupLabel, formatStatusLabel } from "@/lib/ui/labels";

const CONTENT_GROUP_LABELS: Record<ContentGroup, string> = {
  DOCTRINE: "Giáo lý (Cần Cha duyệt bước 2)",
  BIBLE: "Kinh Thánh (Cần Cha duyệt bước 2)",
  THEOLOGY: "Thần học (Cần Cha duyệt bước 2)",
  GENERAL: "Thông thường (Duyệt 1 cấp)",
};

interface SubjectsManagerProps {
  initialSubjects: SubjectRecord[];
  classes: ClassRecord[];
  canCreate: boolean;
  canEdit: boolean;
}

export function SubjectsManager({
  initialSubjects,
  classes,
  canCreate,
  canEdit,
}: SubjectsManagerProps) {
  const [subjects, setSubjects] = useState<SubjectRecord[]>(initialSubjects);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [contentGroup, setContentGroup] = useState<ContentGroup>("DOCTRINE");
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const { notifySuccess, notifyError } = useGlobalNotification();

  const classMap = new Map(classes.map((c) => [c.id, c]));

  function toggleClass(id: string) {
    setSelectedClassIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function refresh() {
    const res = await fetch("/api/subjects");
    if (res.ok) {
      const data = await res.json();
      setSubjects(data.subjects);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const res = await fetch("/api/subjects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          name,
          content_group: contentGroup,
          class_ids: selectedClassIds,
          description,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error ?? "Không thể tạo môn học.";
        setError(msg);
        notifyError({
          title: "Không thể thêm môn học",
          message: msg,
          nextStepText: "Dữ liệu bạn nhập vẫn được giữ nguyên để chỉnh sửa.",
        });
      } else {
        setCode("");
        setName("");
        setDescription("");
        setSelectedClassIds([]);
        setSuccess(`Đã tạo môn học "${data.subject.name}".`);
        notifySuccess({
          title: "Thêm môn học thành công!",
          message: `Đã thêm môn học "${data.subject.name}" vào hệ thống.`,
          details: [
            { label: "Tên môn học", value: data.subject.name },
            { label: "Mã môn", value: data.subject.code },
          ],
          statusText: "Môn học đã sẵn sàng để gán vào Bài học, Chủ đề và Ngân hàng câu hỏi.",
        });
        await refresh();
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleStatus(id: string, status: RecordStatus) {
    const res = await fetch(`/api/subjects/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Quản lý Môn học</h1>
        <p className="mt-1 text-sm text-slate-600">
          Khai báo môn học, liên kết với Ngành/Lớp áp dụng và xác định nhóm nội
          dung cho quy trình phê duyệt.
        </p>
      </div>

      <GuidePanel {...PAGE_GUIDES.subjects} />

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
              Thêm Môn học mới
            </CardTitle>
            <CardDescription>
              Môn thuộc nhóm Giáo lý, Kinh Thánh hoặc Thần học sẽ tự động áp
              dụng bước phê duyệt bổ sung từ Cha trong quy trình phê duyệt.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Mã môn học
                  </label>
                  <Input
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="VD: GL_CAN_BAN"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Tên môn học
                  </label>
                  <Input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="VD: Giáo lý Căn bản"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Nhóm nội dung
                  </label>
                  <select
                    value={contentGroup}
                    onChange={(e) =>
                      setContentGroup(e.target.value as ContentGroup)
                    }
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    {(Object.keys(CONTENT_GROUP_LABELS) as ContentGroup[]).map(
                      (k) => (
                        <option key={k} value={k}>
                          {CONTENT_GROUP_LABELS[k]}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-700">
                  Ngành / Lớp áp dụng
                </label>
                <div className="flex flex-wrap gap-2">
                  {classes.map((cls) => {
                    const checked = selectedClassIds.includes(cls.id);
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => toggleClass(cls.id)}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          checked
                            ? "border-[#1e3a5f] bg-[#1e3a5f] text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {cls.node_type === "SECTOR" ? `[Ngành] ${cls.name}` : cls.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-4">
                <div className="md:col-span-3">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Mô tả
                  </label>
                  <Input
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Mô tả nội dung môn học..."
                  />
                </div>
                <div className="flex items-end">
                  <Button type="submit" disabled={loading} className="w-full">
                    {loading ? "Đang lưu..." : "Tạo môn học"}
                  </Button>
                </div>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Danh sách Môn học ({subjects.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {subjects.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Chưa có môn học nào. Hãy tạo môn học đầu tiên phía trên.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2.5 pr-4">Tên môn học</th>
                    <th className="py-2.5 pr-4">Nhóm nội dung</th>
                    <th className="py-2.5 pr-4">Ngành / Lớp áp dụng</th>
                    <th className="py-2.5 pr-4">Trạng thái</th>
                    {canEdit && <th className="py-2.5 text-right">Thao tác</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subjects.map((sub) => {
                    const cids = safeJsonParse<string[]>(sub.class_ids_json, []);
                    return (
                      <tr key={sub.id}>
                        <td className="py-3 pr-4">
                          <div className="font-medium text-slate-900">
                            {sub.name}
                          </div>
                          {sub.description && (
                            <div className="text-xs text-slate-500">
                              {sub.description}
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={
                              sub.content_group === "GENERAL" ? "default" : "navy"
                            }
                          >
                            {formatContentGroupLabel(sub.content_group)}
                          </Badge>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="flex flex-wrap gap-1">
                            {cids.length === 0 ? (
                              <span className="text-xs text-slate-400">
                                Chưa gán
                              </span>
                            ) : (
                              cids.map((id) => (
                                <Badge key={id} variant="muted">
                                  {classMap.get(id)?.name ?? "Lớp đã lưu trữ"}
                                </Badge>
                              ))
                            )}
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <Badge
                            variant={
                              sub.status === "ACTIVE" ? "success" : "muted"
                            }
                          >
                            {formatStatusLabel(sub.status)}
                          </Badge>
                        </td>
                        {canEdit && (
                          <td className="py-3 text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() =>
                                handleStatus(
                                  sub.id,
                                  sub.status === "ACTIVE" ? "ARCHIVED" : "ACTIVE"
                                )
                              }
                            >
                              {sub.status === "ACTIVE" ? "Lưu trữ" : "Mở lại"}
                            </Button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

