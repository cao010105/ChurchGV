"use client";

import React, { useState } from "react";
import type { RawImportRow, ValidatedImportRow } from "@/lib/services/bulk-import-service";
import { Button } from "@/components/ui/button";
import { useGlobalNotification } from "@/components/notifications/global-notification-provider";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Download, Upload, CheckCircle2, AlertTriangle, X } from "lucide-react";
import { formatQuestionTypeLabel } from "@/lib/ui/labels";

interface BulkImportPanelProps {
  onClose: () => void;
  onImported: () => void;
}

export function BulkImportPanel({ onClose, onImported }: BulkImportPanelProps) {
  const [rows, setRows] = useState<ValidatedImportRow[]>([]);
  const [summary, setSummary] = useState<{
    total: number;
    valid: number;
    duplicates: number;
    invalid: number;
  } | null>(null);
  const [submitToApproval, setSubmitToApproval] = useState(true);
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const { notify, notifyError } = useGlobalNotification();

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setResultMsg(null);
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
      } else {
        setRows(data.rows);
        setSummary(data.summary);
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
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleCommit() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/questions/import/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          rows: rows.map((r) => r.raw),
          submitToApproval,
          skipDuplicates,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data.error ?? "Nhập dữ liệu thất bại.";
        setError(msg);
        notifyError({ title: "Nhập dữ liệu Excel thất bại", message: msg });
      } else {
        const msg = `Đã nhập thành công ${data.importedCount} câu hỏi (bỏ qua ${data.skippedCount} dòng). Toàn bộ câu hỏi đang ở trạng thái ${submitToApproval ? "Chờ duyệt" : "Bản nháp"}.`;
        setResultMsg(msg);
        notify({
          type: data.skippedCount > 0 ? "WARNING" : "SUCCESS",
          title:
            data.skippedCount > 0
              ? "Nhập Excel hoàn tất (có dòng bỏ qua)"
              : "Nhập dữ liệu Excel thành công!",
          message: msg,
          details: [
            { label: "Số câu nhập thành công", value: `${data.importedCount} câu` },
            { label: "Số dòng bỏ qua / lỗi", value: `${data.skippedCount} dòng` },
            {
              label: "Trạng thái sau nhập",
              value: submitToApproval ? "Chờ phê duyệt" : "Bản nháp",
            },
          ],
          statusText:
            "Toàn bộ câu hỏi hợp lệ đã được lưu vào hệ thống (không tự động phê duyệt).",
        });
        onImported();
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Nhập câu hỏi hàng loạt (Excel / CSV)
            </h2>
            <p className="text-xs text-slate-500">
              Kiểm tra lỗi từng dòng, phát hiện trùng lặp và gửi vào hàng chờ
              duyệt (không tự phê duyệt).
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

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center gap-3">
              <a href="/api/questions/import/template">
                <Button type="button" variant="outline" size="sm">
                  <Download className="h-4 w-4" />
                  Tải file mẫu Excel (.xlsx)
                </Button>
              </a>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#1e3a5f] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#162d4a]">
                <Upload className="h-4 w-4" />
                Chọn tệp .xlsx hoặc .csv
                <input
                  type="file"
                  accept=".xlsx,.csv"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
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
            <div className="overflow-x-auto rounded-lg border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="p-2.5">Dòng</th>
                    <th className="p-2.5">Mã Lớp</th>
                    <th className="p-2.5">Mã Môn</th>
                    <th className="p-2.5">Loại</th>
                    <th className="p-2.5">Nội dung câu hỏi</th>
                    <th className="p-2.5">Đáp án</th>
                    <th className="p-2.5">Trạng thái kiểm tra</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r, idx) => (
                    <tr
                      key={r.rowNumber}
                      className={!r.valid ? "bg-rose-50/40" : r.isDuplicate ? "bg-amber-50/40" : ""}
                    >
                      <td className="p-2">{r.rowNumber}</td>
                      <td className="p-2">
                        <Input
                          className="h-8 w-24 text-xs"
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
                          onChange={(e) =>
                            updateCell(idx, "subject_code", e.target.value)
                          }
                        />
                      </td>
                      <td className="p-2">
                        {formatQuestionTypeLabel(r.raw.question_type)}
                      </td>
                      <td className="p-2">
                        <Input
                          className="h-8 min-w-48 text-xs"
                          value={r.raw.stem_html}
                          onChange={(e) =>
                            updateCell(idx, "stem_html", e.target.value)
                          }
                        />
                      </td>
                      <td className="p-2">
                        <Input
                          className="h-8 w-20 text-xs"
                          value={r.raw.correct_answer}
                          onChange={(e) =>
                            updateCell(idx, "correct_answer", e.target.value)
                          }
                        />
                      </td>
                      <td className="p-2">
                        {r.valid && !r.isDuplicate && (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Hợp lệ
                          </span>
                        )}
                        {r.valid && r.isDuplicate && (
                          <span className="inline-flex items-center gap-1 text-amber-700">
                            <AlertTriangle className="h-3.5 w-3.5" /> Trùng lặp
                          </span>
                        )}
                        {!r.valid && (
                          <div className="text-rose-700">{r.errors.join(" ")}</div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-6 py-4">
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={submitToApproval}
                onChange={(e) => setSubmitToApproval(e.target.checked)}
              />
              Gửi thẳng vào hàng chờ duyệt
            </label>
            <label className="flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => setSkipDuplicates(e.target.checked)}
              />
              Bỏ qua dòng trùng lặp
            </label>
          </div>

          <div className="flex items-center gap-2">
            {rows.length > 0 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={loading}
                onClick={revalidate}
              >
                Kiểm tra lại
              </Button>
            )}
            <Button
              type="button"
              disabled={loading || rows.length === 0}
              onClick={handleCommit}
            >
              {loading ? "Đang nhập..." : "Xác nhận nhập câu hỏi"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

