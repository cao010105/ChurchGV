"use client";

import React, { useMemo, useState } from "react";
import type {
  BulkDeleteEntityType,
  BulkDeleteMode,
  BulkDeletePreviewResult,
  BulkDeleteWorkspaceData,
} from "@/modules/admin/application/bulk-delete-service";
import { QUESTION_STATUS_META } from "@/lib/question-labels";
import type { QuestionStatus } from "@/types/domain";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useGlobalNotification } from "@/components/notifications/global-notification-provider";
import {
  AlertTriangle,
  History,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";

const CONFIRM_PHRASE = "XOA DU LIEU HANG LOAT";
const HARD_CONFIRM_PHRASE = "XOA VINH VIEN DU LIEU";

type TabKey = BulkDeleteEntityType | "HISTORY";

interface BulkDeleteManagerProps {
  initialData: BulkDeleteWorkspaceData;
  superAdminEmail: string;
}

export function BulkDeleteManager({
  initialData,
  superAdminEmail,
}: BulkDeleteManagerProps) {
  const [data, setData] = useState<BulkDeleteWorkspaceData>(initialData);
  const [tab, setTab] = useState<TabKey>("LEGACY_SUBJECTS");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [deleteMode, setDeleteMode] = useState<BulkDeleteMode>("SOFT");

  // Filters
  const [search, setSearch] = useState("");
  const [filterDeptId, setFilterDeptId] = useState("");
  const [filterClassId, setFilterClassId] = useState("");
  const [filterSubjectId, setFilterSubjectId] = useState("");
  const [filterTopicId, setFilterTopicId] = useState("");
  const [filterStatus, setFilterStatus] = useState("");

  // Safe confirmation modal state
  const [preview, setPreview] = useState<BulkDeletePreviewResult | null>(null);
  const [confirmPhrase, setConfirmPhrase] = useState("");
  const [hardConfirmPhrase, setHardConfirmPhrase] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [backupAck, setBackupAck] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const { notify, notifyError, notifySuccess } = useGlobalNotification();

  async function reloadWorkspace() {
    const res = await fetch("/api/admin/bulk-delete");
    if (res.ok) {
      const next = (await res.json()) as BulkDeleteWorkspaceData;
      setData(next);
    }
  }

  function switchTab(nextTab: TabKey) {
    setTab(nextTab);
    setSelectedIds([]);
    setSearch("");
    setFilterDeptId("");
    setFilterClassId("");
    setFilterSubjectId("");
    setFilterTopicId("");
    setFilterStatus("");
  }

  const filteredLegacySubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.legacySubjects.filter((s) => {
      if (filterStatus && s.status !== filterStatus) return false;
      if (q && !`${s.code} ${s.name}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data.legacySubjects, search, filterStatus]);

  const filteredClasses = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.classes.filter((c) => {
      if (filterDeptId && c.department_id !== filterDeptId) return false;
      if (filterStatus && c.status !== filterStatus) return false;
      if (
        q &&
        !`${c.code} ${c.name} ${c.department_name}`.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data.classes, filterDeptId, filterStatus, search]);

  const filteredQuestions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.questions.filter((item) => {
      if (filterDeptId && item.department_id !== filterDeptId) return false;
      if (filterClassId && item.class_id !== filterClassId) return false;
      if (filterSubjectId && item.subject_id !== filterSubjectId) return false;
      if (filterTopicId && item.topic_id !== filterTopicId) return false;
      if (filterStatus && item.status !== filterStatus) return false;
      if (
        q &&
        !`${item.code} ${item.stem_preview} ${item.class_name} ${item.topic_name}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [
    data.questions,
    filterDeptId,
    filterClassId,
    filterSubjectId,
    filterTopicId,
    filterStatus,
    search,
  ]);

  const filteredExams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data.exams ?? []).filter((ex) => {
      if (filterDeptId && ex.department_id !== filterDeptId) return false;
      if (filterClassId && ex.class_id !== filterClassId) return false;
      if (filterSubjectId && ex.subject_id !== filterSubjectId) return false;
      if (filterStatus && ex.status !== filterStatus) return false;
      if (
        q &&
        !`${ex.code} ${ex.title} ${ex.class_name} ${ex.subject_name}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data.exams, filterDeptId, filterClassId, filterSubjectId, filterStatus, search]);

  const visibleIds = useMemo(() => {
    if (tab === "LEGACY_SUBJECTS") return filteredLegacySubjects.map((x) => x.id);
    if (tab === "CLASSES") return filteredClasses.map((x) => x.id);
    if (tab === "QUESTIONS") return filteredQuestions.map((x) => x.id);
    if (tab === "EXAMS") return filteredExams.map((x) => x.id);
    return [];
  }, [tab, filteredLegacySubjects, filteredClasses, filteredQuestions, filteredExams]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  function toggleOne(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function toggleAllVisible() {
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedSet.has(id));
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visibleIds);
    }
  }

  async function handleOpenPreview() {
    if (tab === "HISTORY" || selectedIds.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/bulk-delete/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: tab,
          ids: selectedIds,
          mode: deleteMode,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notifyError({
          title: "Không thể xem trước xóa dữ liệu",
          message: json.error ?? "Đã xảy ra lỗi.",
        });
        return;
      }
      setPreview(json);
      setConfirmPhrase("");
      setHardConfirmPhrase("");
      setConfirmEmail("");
      setBackupAck(false);
      setReason("");
    } finally {
      setBusy(false);
    }
  }

  async function handleExecuteDelete() {
    if (!preview) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/bulk-delete/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType: preview.entityType,
          ids: selectedIds,
          mode: preview.mode,
          confirmPhrase,
          hardDeleteConfirmPhrase:
            preview.mode === "HARD" ? hardConfirmPhrase : undefined,
          confirmSuperAdminEmail:
            preview.mode === "HARD" ? confirmEmail : undefined,
          reason,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notifyError({
          title: "Xóa dữ liệu hàng loạt bị từ chối",
          message: json.error ?? "Không thể thực hiện xóa.",
        });
        return;
      }

      setPreview(null);
      setSelectedIds([]);
      await reloadWorkspace();

      notify({
        type: json.failedCount > 0 ? "WARNING" : "SUCCESS",
        title:
          preview.mode === "HARD"
            ? "Hoàn tất xóa vĩnh viễn hàng loạt"
            : "Hoàn tất xóa mềm hàng loạt",
        message: `Đã xử lý ${json.totalProcessed} bản ghi: thành công ${json.succeededCount}, không thể xóa ${json.failedCount}.`,
        details: [
          { label: "Hình thức", value: preview.mode === "HARD" ? "Xóa vĩnh viễn" : "Xóa mềm (có thể khôi phục)" },
          { label: "Thành công", value: `${json.succeededCount} bản ghi` },
          { label: "Không thể xóa", value: `${json.failedCount} bản ghi` },
        ],
        statusText:
          "Toàn bộ thao tác đã được ghi vào Nhật ký kiểm toán bất biến.",
      });
    } finally {
      setBusy(false);
    }
  }

  async function handleRestore(entityType: BulkDeleteEntityType, ids: string[]) {
    if (ids.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/bulk-delete/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entityType,
          ids,
          reason: "Super Admin khôi phục dữ liệu xóa mềm",
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        notifyError({
          title: "Không thể khôi phục",
          message: json.error ?? "Đã xảy ra lỗi.",
        });
        return;
      }
      setSelectedIds([]);
      await reloadWorkspace();
      notifySuccess({
        title: "Khôi phục dữ liệu thành công!",
        message: `Đã khôi phục ${json.restoredCount} bản ghi.`,
      });
    } finally {
      setBusy(false);
    }
  }

  const canSubmitDelete =
    preview !== null &&
    preview.deletableCount > 0 &&
    reason.trim().length >= 5 &&
    confirmPhrase.trim() === CONFIRM_PHRASE &&
    (preview.mode === "SOFT" ||
      (hardConfirmPhrase.trim() === HARD_CONFIRM_PHRASE &&
        confirmEmail.trim().toLowerCase() === superAdminEmail.toLowerCase() &&
        backupAck));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-800">
            <ShieldAlert className="h-3.5 w-3.5" />
            QUẢN TRỊ TỐI CAO • SUPER ADMIN
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900">
            Quản lý &amp; Xóa Dữ liệu Hàng loạt
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Xóa mềm hoặc xóa vĩnh viễn có kiểm soát đối với Môn học cũ, Lớp học
            và Ngân hàng câu hỏi. Tuyệt đối bảo vệ 2 môn mặc định (Giáo lý, Kinh
            Thánh), Ngành cha, Snapshot đề thi cũ và Nhật ký kiểm toán.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            ["LEGACY_SUBJECTS", `Môn học cũ (${data.legacySubjects.length})`],
            ["CLASSES", `Lớp học (${data.classes.length})`],
            ["QUESTIONS", `Ngân hàng câu hỏi (${data.questions.length})`],
            ["EXAMS", `Đề thi (${(data.exams ?? []).length})`],
            ["HISTORY", `Lịch sử xóa (${data.history.length})`],
          ] as Array<[TabKey, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => switchTab(key)}
            className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors ${
              tab === key
                ? "bg-blue-700 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab !== "HISTORY" && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle className="text-base">
                Bộ lọc &amp; Hành động ({selectedIds.length} mục đã chọn)
              </CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={deleteMode}
                  onChange={(e) =>
                    setDeleteMode(e.target.value as BulkDeleteMode)
                  }
                  className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium"
                >
                  <option value="SOFT">
                    Ưu tiên: Xóa mềm (Ẩn / Lưu trữ, có thể khôi phục)
                  </option>
                  <option value="HARD">
                    Nguy hiểm: Xóa vĩnh viễn (Chỉ mục không có ràng buộc)
                  </option>
                </select>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy || selectedIds.length === 0}
                  onClick={() => handleRestore(tab, selectedIds)}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Khôi phục đã chọn
                </Button>

                <Button
                  type="button"
                  size="sm"
                  disabled={busy || selectedIds.length === 0}
                  onClick={handleOpenPreview}
                  className="bg-rose-600 text-white hover:bg-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Xem trước &amp; Xóa ({selectedIds.length})
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Filter Controls */}
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-5">
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm kiếm theo mã, tên, nội dung..."
                  className="pl-9"
                />
              </div>

              {(tab === "CLASSES" || tab === "QUESTIONS" || tab === "EXAMS") && (
                <select
                  value={filterDeptId}
                  onChange={(e) => {
                    setFilterDeptId(e.target.value);
                    setFilterClassId("");
                  }}
                  className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                >
                  <option value="">Tất cả Ngành</option>
                  {data.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              )}

              {(tab === "QUESTIONS" || tab === "EXAMS") && (
                <>
                  <select
                    value={filterClassId}
                    onChange={(e) => setFilterClassId(e.target.value)}
                    className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                  >
                    <option value="">Tất cả Lớp</option>
                    {data.classes
                      .filter(
                        (c) => !filterDeptId || c.department_id === filterDeptId
                      )
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>

                  <select
                    value={filterSubjectId}
                    onChange={(e) => {
                      setFilterSubjectId(e.target.value);
                      setFilterTopicId("");
                    }}
                    className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                  >
                    <option value="">Tất cả Môn học</option>
                    {data.subjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>

                  {tab === "QUESTIONS" && (
                    <select
                      value={filterTopicId}
                      onChange={(e) => setFilterTopicId(e.target.value)}
                      className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
                    >
                      <option value="">Tất cả Chủ đề</option>
                      {data.topics
                        .filter(
                          (t) =>
                            !filterSubjectId || t.subject_id === filterSubjectId
                        )
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                    </select>
                  )}
                </>
              )}

              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="h-10 rounded-lg border border-slate-300 bg-white px-2.5 text-sm"
              >
                <option value="">Tất cả Trạng thái</option>
                {tab === "QUESTIONS" ? (
                  (Object.keys(QUESTION_STATUS_META) as QuestionStatus[]).map(
                    (st) => (
                      <option key={st} value={st}>
                        {QUESTION_STATUS_META[st].label}
                      </option>
                    )
                  )
                ) : tab === "EXAMS" ? (
                  <>
                    <option value="DRAFT">Bản nháp</option>
                    <option value="VALIDATED">Đã kiểm tra</option>
                    <option value="LOCKED">Đã khóa</option>
                    <option value="ARCHIVED">Đã lưu trữ (Xóa mềm)</option>
                  </>
                ) : (
                  <>
                    <option value="ACTIVE">Đang hoạt động</option>
                    <option value="INACTIVE">Đã ẩn / Xóa mềm</option>
                  </>
                )}
              </select>
            </div>

            {/* Data Table */}
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="w-10 p-3">
                      <input
                        type="checkbox"
                        checked={
                          visibleIds.length > 0 &&
                          visibleIds.every((id) => selectedSet.has(id))
                        }
                        onChange={toggleAllVisible}
                        aria-label="Chọn tất cả"
                      />
                    </th>
                    <th className="p-3">Mã / Tên</th>
                    <th className="p-3">Phân loại</th>
                    <th className="p-3">Dữ liệu liên quan</th>
                    <th className="p-3">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {tab === "LEGACY_SUBJECTS" &&
                    (filteredLegacySubjects.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="p-8 text-center text-slate-500"
                        >
                          Không có môn học cũ nào cần xóa (2 môn mặc định Giáo
                          lý &amp; Kinh Thánh được bảo vệ cố định).
                        </td>
                      </tr>
                    ) : (
                      filteredLegacySubjects.map((s) => (
                        <tr key={s.id} className="hover:bg-slate-50">
                          <td className="p-3">
                            <input
                              type="checkbox"
                              checked={selectedSet.has(s.id)}
                              onChange={() => toggleOne(s.id)}
                            />
                          </td>
                          <td className="p-3">
                            <div className="font-semibold text-slate-900">
                              {s.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {s.code}
                            </div>
                          </td>
                          <td className="p-3 text-slate-600">Môn học cũ</td>
                          <td className="p-3 text-slate-700">
                            {s.questionCount} câu hỏi • {s.topicCount} chủ đề •{" "}
                            {s.lessonCount} bài học • {s.examCount} đề thi
                          </td>
                          <td className="p-3">
                            <Badge
                              variant={
                                s.status === "ACTIVE" ? "success" : "muted"
                              }
                            >
                              {s.status === "ACTIVE"
                                ? "Đang hoạt động"
                                : "Đã ẩn (Xóa mềm)"}
                            </Badge>
                          </td>
                        </tr>
                      ))
                    ))}

                  {tab === "CLASSES" &&
                    (filteredClasses.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="p-8 text-center text-slate-500"
                        >
                          Không có lớp học phù hợp bộ lọc.
                        </td>
                      </tr>
                    ) : (
                      filteredClasses.map((c) => (
                        <tr key={c.id} className="hover:bg-slate-50">
                          <td className="p-3">
                            <input
                              type="checkbox"
                              checked={selectedSet.has(c.id)}
                              onChange={() => toggleOne(c.id)}
                            />
                          </td>
                          <td className="p-3">
                            <div className="font-semibold text-slate-900">
                              {c.name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {c.code}
                            </div>
                          </td>
                          <td className="p-3 text-slate-600">
                            {c.department_name}
                          </td>
                          <td className="p-3 text-slate-700">
                            {c.questionCount} câu hỏi • {c.lessonCount} bài học •{" "}
                            {c.examCount} đề thi • {c.blueprintCount} ma trận
                          </td>
                          <td className="p-3">
                            <Badge
                              variant={
                                c.status === "ACTIVE" ? "success" : "muted"
                              }
                            >
                              {c.status === "ACTIVE"
                                ? "Đang hoạt động"
                                : "Đã ẩn (Xóa mềm)"}
                            </Badge>
                          </td>
                        </tr>
                      ))
                    ))}

                  {tab === "QUESTIONS" &&
                    (filteredQuestions.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="p-8 text-center text-slate-500"
                        >
                          Không có câu hỏi nào phù hợp bộ lọc.
                        </td>
                      </tr>
                    ) : (
                      filteredQuestions.map((q) => {
                        const stMeta = QUESTION_STATUS_META[q.status];
                        return (
                          <tr key={q.id} className="hover:bg-slate-50">
                            <td className="p-3">
                              <input
                                type="checkbox"
                                checked={selectedSet.has(q.id)}
                                onChange={() => toggleOne(q.id)}
                              />
                            </td>
                            <td className="max-w-md p-3">
                              <div className="font-semibold text-slate-900">
                                {q.code}
                              </div>
                              <div className="line-clamp-1 text-slate-600">
                                {q.stem_preview}
                              </div>
                            </td>
                            <td className="p-3 text-slate-600">
                              <div>
                                {q.department_name
                                  ? `${q.department_name} • `
                                  : ""}
                                {q.class_name}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {q.subject_name}
                                {q.topic_name ? ` • ${q.topic_name}` : ""}
                              </div>
                            </td>
                            <td className="p-3 text-slate-700">
                              {q.usedInExamCount > 0 ? (
                                <span className="font-medium text-amber-700">
                                  Dùng trong {q.usedInExamCount} đề thi
                                </span>
                              ) : (
                                "Chưa vào đề"
                              )}
                              {q.approvalCount > 0 &&
                                ` • ${q.approvalCount} lượt duyệt`}
                            </td>
                            <td className="p-3">
                              <Badge variant={stMeta.variant}>
                                {stMeta.label}
                              </Badge>
                            </td>
                          </tr>
                        );
                      })
                    ))}
                  {tab === "EXAMS" &&
                    (filteredExams.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="p-8 text-center text-slate-500"
                        >
                          Không có đề thi nào phù hợp bộ lọc.
                        </td>
                      </tr>
                    ) : (
                      filteredExams.map((ex) => (
                        <tr key={ex.id} className="hover:bg-slate-50">
                          <td className="p-3">
                            <input
                              type="checkbox"
                              checked={selectedSet.has(ex.id)}
                              onChange={() => toggleOne(ex.id)}
                            />
                          </td>
                          <td className="p-3">
                            <div className="font-semibold text-slate-900">
                              {ex.title}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {ex.code}
                            </div>
                          </td>
                          <td className="p-3 text-slate-600">
                            <div>
                              {ex.department_name
                                ? `${ex.department_name} • `
                                : ""}
                              {ex.class_name}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              {ex.subject_name}
                            </div>
                          </td>
                          <td className="p-3 text-slate-700">
                            {ex.variantCount} mã đề • {ex.questionCount} câu/đề •{" "}
                            {ex.exportCount} lượt xuất
                          </td>
                          <td className="p-3">
                            <Badge
                              variant={
                                ex.status === "ARCHIVED"
                                  ? "muted"
                                  : ex.status === "LOCKED"
                                    ? "warning"
                                    : "success"
                              }
                            >
                              {ex.status === "ARCHIVED"
                                ? "Đã lưu trữ (Xóa mềm)"
                                : ex.status === "LOCKED"
                                  ? "Đã khóa"
                                  : ex.status === "VALIDATED"
                                    ? "Đã kiểm tra"
                                    : "Bản nháp"}
                            </Badge>
                          </td>
                        </tr>
                      ))
                    ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* History Tab */}
      {tab === "HISTORY" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <History className="h-4 w-4 text-blue-700" />
              Nhật ký kiểm toán xóa &amp; khôi phục dữ liệu (Bất biến)
            </CardTitle>
          </CardHeader>
          <CardContent>
            {data.history.length === 0 ? (
              <div className="py-10 text-center text-sm text-slate-500">
                Chưa có thao tác xóa dữ liệu hàng loạt nào được ghi nhận.
              </div>
            ) : (
              <div className="space-y-3">
                {data.history.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge
                          variant={
                            log.action === "BULK_DELETE_HARD"
                              ? "danger"
                              : log.action === "BULK_DELETE_SOFT"
                                ? "warning"
                                : "success"
                          }
                        >
                          {log.action === "BULK_DELETE_HARD"
                            ? "Xóa vĩnh viễn"
                            : log.action === "BULK_DELETE_SOFT"
                              ? "Xóa mềm"
                              : "Khôi phục"}
                        </Badge>
                        <span className="font-semibold text-slate-900">
                          {log.user_email}
                        </span>
                      </div>
                      <span className="text-slate-500">
                        {new Date(log.created_at).toLocaleString("vi-VN")}
                      </span>
                    </div>
                    <div className="mt-1.5 text-slate-700">
                      <strong>Lý do:</strong>{" "}
                      {String(log.summary.reason ?? "Không có")}
                    </div>
                    <div className="mt-1 text-slate-600">
                      Thành công:{" "}
                      <strong>
                        {String(
                          log.summary.succeededCount ??
                            log.summary.restoredCount ??
                            0
                        )}
                      </strong>
                      {log.summary.failedCount !== undefined && (
                        <>
                          {" "}
                          • Không thể xóa:{" "}
                          <strong>{String(log.summary.failedCount)}</strong>
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Safe 6-Step Confirmation Preview Modal */}
      {preview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-rose-200 bg-rose-50 px-6 py-4 rounded-t-2xl">
              <div className="flex items-center gap-2 text-rose-900">
                <AlertTriangle className="h-5 w-5 text-rose-600" />
                <div>
                  <h2 className="text-base font-bold">
                    Xác nhận{" "}
                    {preview.mode === "HARD"
                      ? "XÓA VĨNH VIỄN"
                      : "XÓA MỀM"}{" "}
                    dữ liệu hàng loạt
                  </h2>
                  <p className="text-xs text-rose-700">
                    Đủ điều kiện xóa: {preview.deletableCount} • Bị chặn bảo vệ:{" "}
                    {preview.blockedCount} / Tổng {preview.totalRequested} mục
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6 text-xs">
              {preview.globalWarnings.map((w, idx) => (
                <div
                  key={idx}
                  className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900"
                >
                  {w}
                </div>
              ))}

              <div className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
                {preview.items.map((item) => (
                  <div
                    key={item.id}
                    className={`p-3 ${
                      !item.canDelete ? "bg-rose-50/60" : "bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {item.label} ({item.code})
                      </span>
                      <Badge variant={item.canDelete ? "warning" : "danger"}>
                        {item.canDelete ? "Sẽ xóa" : "Bị chặn"}
                      </Badge>
                    </div>
                    {item.blockedReason && (
                      <div className="mt-1 text-rose-700">
                        {item.blockedReason}
                      </div>
                    )}
                    {item.warnings.map((w, i) => (
                      <div key={i} className="mt-1 text-amber-700">
                        ⚠ {w}
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Lý do xóa dữ liệu (bắt buộc lưu Nhật ký kiểm toán) *
                </label>
                <Input
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="VD: Dọn dẹp môn học cũ sau khi chuẩn hóa 2 môn Giáo lý & Kinh Thánh..."
                />
              </div>

              <div>
                <label className="mb-1 block font-semibold text-slate-700">
                  Nhập chính xác cụm từ xác nhận:{" "}
                  <span className="font-mono text-rose-700">
                    {CONFIRM_PHRASE}
                  </span>
                </label>
                <Input
                  value={confirmPhrase}
                  onChange={(e) => setConfirmPhrase(e.target.value)}
                  placeholder={CONFIRM_PHRASE}
                />
              </div>

              {preview.mode === "HARD" && (
                <div className="space-y-3 rounded-xl border border-rose-300 bg-rose-50/70 p-4">
                  <div className="font-bold text-rose-900">
                    Xác thực bổ sung cho Xóa Vĩnh Viễn (Super Admin):
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-rose-800">
                      Nhập lại Email Super Admin đang đăng nhập ({superAdminEmail}):
                    </label>
                    <Input
                      value={confirmEmail}
                      onChange={(e) => setConfirmEmail(e.target.value)}
                      placeholder={superAdminEmail}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-medium text-rose-800">
                      Nhập cụm từ xác nhận xóa vĩnh viễn:{" "}
                      <span className="font-mono font-bold">
                        {HARD_CONFIRM_PHRASE}
                      </span>
                    </label>
                    <Input
                      value={hardConfirmPhrase}
                      onChange={(e) => setHardConfirmPhrase(e.target.value)}
                      placeholder={HARD_CONFIRM_PHRASE}
                    />
                  </div>
                  <label className="flex items-start gap-2 text-rose-900">
                    <input
                      type="checkbox"
                      checked={backupAck}
                      onChange={(e) => setBackupAck(e.target.checked)}
                      className="mt-0.5"
                    />
                    <span>
                      Tôi xác nhận đã có bản sao lưu dữ liệu và hiểu rằng thao
                      tác xóa vĩnh viễn không thể hoàn tác.
                    </span>
                  </label>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-6 py-4">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPreview(null)}
              >
                Hủy bỏ
              </Button>
              <Button
                type="button"
                disabled={busy || !canSubmitDelete}
                onClick={handleExecuteDelete}
                className="bg-rose-600 text-white hover:bg-rose-700"
              >
                {busy
                  ? "Đang thực hiện..."
                  : `Xác nhận xóa (${preview.deletableCount} mục)`}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

