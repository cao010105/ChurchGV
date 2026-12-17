"use client";

import React, { useMemo, useState } from "react";
import type { RawImportRow, ValidatedImportRow } from "@/lib/services/bulk-import-service";
import { Button } from "@/components/ui/button";
import { useGlobalNotification } from "@/components/notifications/global-notification-provider";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  Upload,
  X,
} from "lucide-react";
import { formatQuestionTypeLabel } from "@/lib/ui/labels";

interface BulkImportPanelProps {
  onClose: () => void;
  onImported: () => void;
}

const WIZARD_STEPS = [
  "Tải mẫu",
  "Tải lên",
  "Đọc file",
  "Kiểm tra",
  "Xem trước",
  "Xác nhận",
  "Hoàn tất",
] as const;

type PreviewFilter = "ALL" | "VALID" | "INVALID" | "DUPLICATE";

export function BulkImportPanel({ onClose, onImported }: BulkImportPanelProps) {
  const [rows, setRows] = useState<ValidatedImportRow[]>([]);
  const [fileName, setFileName] = useState<string>("");
  const [idempotencyKey, setIdempotencyKey] = useState<string>("");
  const [summary, setSummary] = useState<{
    total: number;
    valid: number;
    duplicates: number;
    invalid: number;
  } | null>(null);
  const [previewFilter, setPreviewFilter] = useState<PreviewFilter>("ALL");
  const [importMode, setImportMode] = useState<"VALID_ONLY" | "ALL_OR_NOTHING">(
    "VALID_ONLY"
  );
  const [submitToApproval, setSubmitToApproval] = useState(true);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [loading, setLoading] = useState(false);
  const [downloadingErrors, setDownloadingErrors] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const { notify, notifyError } = useGlobalNotification();

  const filteredRows = useMemo(() => {
    return rows
      .map((row, idx) => ({ row, idx }))
      .filter(({ row }) => {
        if (previewFilter === "VALID") return row.valid && !row.isDuplicate;
        if (previewFilter === "INVALID") return !row.valid;
        if (previewFilter === "DUPLICATE") return row.isDuplicate;
        return true;
      });
  }, [rows, previewFilter]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setResultMsg(null);
    setFileName(file.name);
    setIdempotencyKey(`imp_${file.name}_${file.size}_${Date.now()}`);
    setCurrentStep(3);
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/questions/import/preview", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể đọc tệp Excel/CSV.");
        setCurrentStep(2);
      } else {
        setRows(data.rows);
        setSummary(data.summary);
        setPreviewFilter("ALL");
        setCurrentStep(5);
      }
    } finally {
      setLoading(false);
    }
  }

  function updateCell(idx: number, field: keyof RawImportRow, value: string) {
    setRows((prev) =>
      prev.map((r, i) =>
        i === idx ? { ...r, raw: { ...r.raw, [field]: value } } : r
      )
    );
  }

  async function revalidate() {
    setLoading(true);
    setCurrentStep(4);
    try {
      const res = await fetch("/api/questions/import/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: rows.map((r) => r.raw) }),
      });
      const data = await res.json();
      if (res.ok) {
        setRows(data.rows);
        setSummary(data.summary);
        setCurrentStep(5);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleDownloadErrorExcel() {
    const invalidRows = rows.filter((r) => !r.valid);
    if (invalidRows.length === 0) return;
    setDownloadingErrors(true);
    try {
      const res = await fetch("/api/questions/import/errors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows: invalidRows }),
      });
      if (!res.ok) {
        notifyError({
          title: "Không thể tải file lỗi",
          message: "Đã xảy ra lỗi khi tạo file báo cáo dòng lỗi.",
        });
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "BAO_CAO_LOI_NHAP_CAU_HOI.xlsx";
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloadingErrors(false);
    }
  }

  async function handleCommit() {
    setLoading(true);
    setError(null);
    setCurrentStep(6);
    try {
      const res = await fetch("/api/questions/import/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: rows.map((r) => r.raw),
          submitToApproval,
          skipDuplicates,
          mode: importMode,
          fileName: fileName || "import.xlsx",
          idempotencyKey,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error ?? "Nhập dữ liệu thất bại.";
        setError(msg);
        setCurrentStep(5);
        notifyError({ title: "Nhập dữ liệu Excel thất bại", message: msg });
      } else {
        setCurrentStep(7);
        const msg = `Đã nhập thành công ${data.importedCount} câu hỏi (bỏ qua ${data.skippedCount} dòng). Toàn bộ câu hỏi đang ở trạng thái ${submitToApproval ? "Chờ phê duyệt" : "Bản nháp"}.`;
        setResultMsg(msg);
        notify({
          type: data.skippedCount > 0 ? "WARNING" : "SUCCESS",
          title:
            data.skippedCount > 0
              ? "Nhập Excel hoàn tất (có dòng bỏ qua)"
              : "Nhập dữ liệu Excel thành công!",
          message: msg,
          details: [
            { label: "Tệp nguồn", value: fileName || "Excel" },
            { label: "Số câu nhập thành công", value: `${data.importedCount} câu` },
            { label: "Số dòng bỏ qua / lỗi", value: `${data.skippedCount} dòng` },
            {
              label: "Trạng thái sau nhập",
              value: submitToApproval ? "Chờ phê duyệt" : "Bản nháp",
            },
          ],
          statusText:
            "Toàn bộ câu hỏi hợp lệ đã được lưu kèm liên kết Ngành – Lớp – Bài học (không tự động phê duyệt).",
        });
        onImported();
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Nhập câu hỏi hàng loạt theo Ngành – Lớp – Bài học
            </h2>
            <p className="text-xs text-slate-500">
              File mẫu động 6 sheet từ dữ liệu thật. Kiểm tra lỗi từng dòng và gửi vào hàng chờ phê duyệt (không tự duyệt).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 7-step progress indicator */}
        <div className="border-b border-slate-100 bg-slate-50/70 px-6 py-2.5">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {WIZARD_STEPS.map((label, idx) => {
              const stepNum = idx + 1;
              const isDone = stepNum < currentStep;
              const isActive = stepNum === currentStep;
              return (
                <div key={label} className="flex items-center gap-1.5">
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                      isDone
                        ? "bg-emerald-600 text-white"
                        : isActive
                          ? "bg-blue-700 text-white"
                          : "bg-slate-200 text-slate-500"
                    }`}
                  >
                    {stepNum}
                  </span>
                  <span
                    className={
                      isActive
                        ? "font-semibold text-blue-900"
                        : isDone
                          ? "font-medium text-emerald-700"
                          : "text-slate-400"
                    }
                  >
                    {label}
                  </span>
                  {idx < WIZARD_STEPS.length - 1 && (
                    <span className="text-slate-300">→</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="/api/questions/import/template"
                onClick={() => setCurrentStep((s) => Math.max(s, 2))}
              >
                <Button type="button" variant="outline" size="sm">
                  <Download className="h-4 w-4" />
                  Tải file mẫu 6 sheet (.xlsx)
                </Button>
              </a>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#1e3a5f] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#162d4a]">
                <Upload className="h-4 w-4" />
                {fileName ? `Đổi tệp (${fileName})` : "Chọn tệp .xlsx hoặc .csv"}
                <input
                  type="file"
                  accept=".xlsx,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              {summary && summary.invalid > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={downloadingErrors}
                  onClick={handleDownloadErrorExcel}
                  className="border-rose-200 text-rose-700 hover:bg-rose-50"
                >
                  <FileSpreadsheet className="h-4 w-4" />
                  {downloadingErrors ? "Đang xuất..." : `Tải file lỗi (${summary.invalid} dòng)`}
                </Button>
              )}
            </div>

            {summary && (
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge>Tổng: {summary.total}</Badge>
                <Badge variant="success">Hợp lệ: {summary.valid}</Badge>
                <Badge variant="warning">Trùng: {summary.duplicates}</Badge>
                <Badge variant="danger">Lỗi: {summary.invalid}</Badge>
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
              {error}
            </div>
          )}
          {resultMsg && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
              {resultMsg}
            </div>
          )}

          {rows.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5 text-xs">
                  {(
                    [
                      ["ALL", `Tất cả (${rows.length})`],
                      ["VALID", `Hợp lệ (${summary?.valid ?? 0})`],
                      ["INVALID", `Có lỗi (${summary?.invalid ?? 0})`],
                      ["DUPLICATE", `Trùng lặp (${summary?.duplicates ?? 0})`],
                    ] as Array<[PreviewFilter, string]>
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setPreviewFilter(key)}
                      className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                        previewFilter === key
                          ? "bg-blue-700 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loading}
                  onClick={revalidate}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Kiểm tra lại sau khi sửa
                </Button>
              </div>

              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 uppercase text-slate-500">
                    <tr>
                      <th className="p-2.5">Dòng</th>
                      <th className="p-2.5">Mã Ngành</th>
                      <th className="p-2.5">Mã Lớp</th>
                      <th className="p-2.5">Mã Môn</th>
                      <th className="p-2.5">Mã Chủ đề</th>
                      <th className="p-2.5">Loại</th>
                      <th className="p-2.5">Nội dung câu hỏi</th>
                      <th className="p-2.5">Đáp án</th>
                      <th className="p-2.5">Trạng thái kiểm tra</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredRows.map(({ row: r, idx }) => (
                      <tr
                        key={r.rowNumber}
                        className={
                          !r.valid
                            ? "bg-rose-50/40"
                            : r.isDuplicate
                              ? "bg-amber-50/40"
                              : ""
                        }
                      >
                        <td className="p-2 font-medium text-slate-500">
                          {r.rowNumber}
                        </td>
                        <td className="p-2">
                          <Input
                            className="h-8 w-24 text-xs"
                            value={r.raw.department_code ?? ""}
                            onChange={(e) =>
                              updateCell(idx, "department_code", e.target.value)
                            }
                          />
                        </td>
                        <td className="p-2">
                          <Input
                            className="h-8 w-28 text-xs"
                            value={r.raw.class_code}
                            onChange={(e) =>
                              updateCell(idx, "class_code", e.target.value)
                            }
                          />
                        </td>
                        <td className="p-2">
                          <Input
                            className="h-8 w-28 text-xs"
                            value={r.raw.subject_code}
                            placeholder="GIAO_LY / KINH_THANH"
                            onChange={(e) =>
                              updateCell(idx, "subject_code", e.target.value)
                            }
                          />
                        </td>
                        <td className="p-2">
                          <Input
                            className="h-8 w-32 text-xs"
                            value={r.raw.topic_code ?? ""}
                            placeholder="Mã chủ đề"
                            onChange={(e) =>
                              updateCell(idx, "topic_code", e.target.value)
                            }
                          />
                          {r.resolved?.topic_name && (
                            <div className="mt-1 text-[10px] text-emerald-700">
                              {r.resolved.topic_name}
                            </div>
                          )}
                        </td>
                        <td className="p-2 whitespace-nowrap">
                          {formatQuestionTypeLabel(r.raw.question_type)}
                        </td>
                        <td className="p-2">
                          <Input
                            className="h-8 min-w-44 text-xs"
                            value={r.raw.stem_html}
                            onChange={(e) =>
                              updateCell(idx, "stem_html", e.target.value)
                            }
                          />
                        </td>
                        <td className="p-2">
                          <Input
                            className="h-8 w-16 text-xs"
                            value={r.raw.correct_answer}
                            onChange={(e) =>
                              updateCell(idx, "correct_answer", e.target.value)
                            }
                          />
                        </td>
                        <td className="p-2 min-w-48">
                          {r.valid && !r.isDuplicate && (
                            <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Hợp lệ
                            </span>
                          )}
                          {r.valid && r.isDuplicate && (
                            <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                              <AlertTriangle className="h-3.5 w-3.5" /> Trùng nội dung
                            </span>
                          )}
                          {!r.valid && (
                            <ul className="list-disc space-y-0.5 pl-4 text-rose-700">
                              {r.errors.map((err, eIdx) => (
                                <li key={eIdx}>{err}</li>
                              ))}
                            </ul>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-6 py-4">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={submitToApproval}
                onChange={(e) => setSubmitToApproval(e.target.checked)}
              />
              Gửi ngay vào hàng chờ phê duyệt (khuyến nghị)
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => setSkipDuplicates(e.target.checked)}
              />
              Bỏ qua dòng trùng lặp
            </label>
            <select
              value={importMode}
              onChange={(e) =>
                setImportMode(e.target.value as "VALID_ONLY" | "ALL_OR_NOTHING")
              }
              className="h-8 rounded-lg border border-slate-300 bg-white px-2 text-xs"
            >
              <option value="VALID_ONLY">Chỉ nhập các dòng hợp lệ</option>
              <option value="ALL_OR_NOTHING">Dừng toàn bộ nếu có dòng lỗi</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Đóng
            </Button>
            <Button
              type="button"
              disabled={loading || rows.length === 0 || currentStep === 7}
              onClick={handleCommit}
            >
              {loading
                ? "Đang nhập..."
                : `Xác nhận nhập (${summary?.valid ?? 0} câu hợp lệ)`}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
