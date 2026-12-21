"use client";

import React, { useState } from "react";
import Link from "next/link";
import type { ExamDetail, ExamListItem } from "@/lib/services/exam-generator-service";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  DEFAULT_PAGE_SIZE,
  Pagination,
  paginateItems,
} from "@/components/ui/pagination";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Eye, FilePlus2, X, CheckCircle2, Trash2, AlertTriangle } from "lucide-react";
import { formatSelectionModeLabel } from "@/lib/ui/labels";
import { GuidePanel } from "@/components/shared/guide-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";
import { useGlobalNotification } from "@/components/notifications/global-notification-provider";

export function ExamListView({
  initialExams,
  canCreate,
  canDelete = false,
  isSuperAdmin = false,
}: {
  initialExams: ExamListItem[];
  canCreate: boolean;
  canDelete?: boolean;
  isSuperAdmin?: boolean;
}) {
  const [exams, setExams] = useState(initialExams);
  const [page, setPage] = useState(1);
  const [detail, setDetail] = useState<ExamDetail | null>(null);
  const [activeCode, setActiveCode] = useState<string>("001");
  const [showAnswers, setShowAnswers] = useState(true);
  const [deletingExam, setDeletingExam] = useState<ExamListItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { notifySuccess, notifyError } = useGlobalNotification();

  async function confirmDeleteExam() {
    if (!deletingExam) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/exams/${deletingExam.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        notifyError({
          title: "Không thể xóa đề thi",
          message: data.error ?? "Đã xảy ra lỗi khi xóa đề thi.",
        });
      } else {
        setExams((prev) => prev.filter((x) => x.id !== deletingExam.id));
        notifySuccess({
          title: "Đã xóa đề thi thành công!",
          message: `Đề thi "${deletingExam.title}" (${deletingExam.code}) đã được chuyển sang trạng thái lưu trữ.`,
          statusText:
            "Snapshot đề thi cũ và nhật ký kiểm toán vẫn được bảo toàn; Super Admin có thể khôi phục trong mục Xóa dữ liệu hàng loạt.",
        });
        setDeletingExam(null);
      }
    } finally {
      setDeleting(false);
    }
  }

  async function openExam(id: string) {
    const res = await fetch(`/api/exams/${id}`);
    if (res.ok) {
      const data = await res.json();
      setDetail(data.exam);
      setActiveCode(data.exam.versions[0]?.exam_code ?? "001");
    }
  }

  const activeVersion =
    detail?.versions.find((v) => v.exam_code === activeCode) ??
    detail?.versions[0] ??
    null;

  const pagedExams = paginateItems(exams, page, DEFAULT_PAGE_SIZE);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Quản lý Đề thi</h1>
          <p className="mt-1 text-sm text-slate-600">
            Danh sách đề thi đã tạo kèm các mã đề độc lập (001, 002, 003...) và
            bảng đáp án tương ứng.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isSuperAdmin && (
            <Link href="/admin/data-management">
              <Button variant="outline" className="border-rose-200 text-rose-700 hover:bg-rose-50">
                <Trash2 className="h-4 w-4" />
                Xóa hàng loạt (Super Admin)
              </Button>
            </Link>
          )}
          {canCreate && (
            <Link href="/exams/create">
              <Button>
                <FilePlus2 className="h-4 w-4" />
                Tạo đề thi mới
              </Button>
            </Link>
          )}
        </div>
      </div>

      <GuidePanel {...PAGE_GUIDES.exams} />

      <Card>
        <CardHeader>
          <CardTitle>Đề thi đã tạo ({exams.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {exams.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              Chưa có đề thi nào được tạo. Hãy vào mục &ldquo;Tạo đề thi&rdquo;
              để tạo đề từ ngân hàng câu hỏi đã phê duyệt.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <th className="py-2.5 pr-3">Mã đề gốc</th>
                    <th className="py-2.5 pr-3">Tên đề thi</th>
                    <th className="py-2.5 pr-3">Lớp / Môn</th>
                    <th className="py-2.5 pr-3">Số câu / Điểm</th>
                    <th className="py-2.5 pr-3">Các mã đề</th>
                    <th className="py-2.5 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {pagedExams.items.map((ex) => (
                    <tr key={ex.id}>
                      <td className="py-3 pr-3 text-xs font-medium text-slate-700">
                        {ex.code}
                      </td>
                      <td className="py-3 pr-3">
                        <div className="font-medium text-slate-900">
                          {ex.title}
                        </div>
                        <div className="text-xs text-slate-500">
                          {ex.duration_minutes} phút • Chế độ:{" "}
                          {formatSelectionModeLabel(ex.selection_mode)}
                        </div>
                      </td>
                      <td className="py-3 pr-3 text-xs">
                        <div>{ex.class_name}</div>
                        <div className="text-slate-500">{ex.subject_name}</div>
                      </td>
                      <td className="py-3 pr-3 text-xs">
                        <strong>{ex.question_count} câu</strong> /{" "}
                        {ex.total_points}đ
                      </td>
                      <td className="py-3 pr-3">
                        <div className="flex flex-wrap gap-1">
                          {ex.variant_codes.map((c) => (
                            <Badge key={c} variant="navy">
                              Mã {c}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 text-right">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Link href={`/exams/${ex.id}/editor`}>
                            <Button size="sm">Biên tập &amp; Xuất</Button>
                          </Link>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openExam(ex.id)}
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Xem nhanh
                          </Button>
                          {canDelete && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setDeletingExam(ex)}
                              className="border-rose-200 text-rose-700 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Xóa
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Pagination
            page={pagedExams.page}
            pageSize={DEFAULT_PAGE_SIZE}
            total={pagedExams.total}
            onPageChange={setPage}
          />
        </CardContent>
      </Card>

      {/* Safe Delete Exam Confirmation Modal */}
      {deletingExam && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-100 text-rose-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Xác nhận xóa đề thi?
                </h3>
                <p className="mt-1 text-xs text-slate-600">
                  Bạn sắp xóa đề thi{" "}
                  <strong>
                    {deletingExam.title} ({deletingExam.code})
                  </strong>{" "}
                  gồm {deletingExam.variant_codes.length} mã đề. Đề thi sẽ được
                  ẩn khỏi danh sách (xóa mềm) và vẫn bảo toàn snapshot để kiểm
                  toán.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={deleting}
                onClick={() => setDeletingExam(null)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={deleting}
                onClick={confirmDeleteExam}
                className="bg-rose-600 text-white hover:bg-rose-700"
              >
                {deleting ? "Đang xóa..." : "Xác nhận xóa"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Exam Detail & Multi-Code Snapshot Modal */}
      {detail && activeVersion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="flex max-h-[92vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {detail.title} ({detail.code})
                </h3>
                <p className="text-xs text-slate-500">
                  {detail.class_name} • {detail.subject_name} •{" "}
                  {detail.duration_minutes} phút • {detail.total_points} điểm
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-6 py-3">
              <div className="flex flex-wrap gap-1.5">
                {detail.versions.map((v) => (
                  <Button
                    key={v.id}
                    size="sm"
                    variant={v.exam_code === activeCode ? "default" : "outline"}
                    onClick={() => setActiveCode(v.exam_code)}
                  >
                    Mã đề {v.exam_code}
                  </Button>
                ))}
              </div>
              <label className="flex items-center gap-1.5 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={showAnswers}
                  onChange={(e) => setShowAnswers(e.target.checked)}
                />
                Hiển thị đáp án đúng
              </label>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6 text-sm">
              {/* Quick Answer Key Table */}
              {showAnswers && (
                <Card className="border-emerald-200 bg-emerald-50/40">
                  <CardHeader className="py-3">
                    <CardTitle className="flex items-center gap-1.5 text-sm text-emerald-900">
                      <CheckCircle2 className="h-4 w-4" />
                      Bảng Đáp án riêng - Mã đề {activeVersion.exam_code}
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Đáp án đã tự động khớp theo thứ tự câu và phương án của mã
                      đề này.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-2 py-3">
                    {activeVersion.questions.map((eq) => (
                      <span
                        key={eq.id}
                        className="rounded-md border border-emerald-200 bg-white px-2.5 py-1 text-xs font-medium text-emerald-900"
                      >
                        Câu {eq.order_index}:{" "}
                        <strong>
                          {eq.snapshot.correct_keys.length > 0
                            ? eq.snapshot.correct_keys.join(", ")
                            : eq.snapshot.answer_key_text || "Tự luận"}
                        </strong>
                      </span>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Frozen Snapshot Questions */}
              <div className="space-y-4">
                {activeVersion.questions.map((eq) => (
                  <div
                    key={eq.id}
                    className="rounded-xl border border-slate-200 p-4"
                  >
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-semibold text-[#1e3a5f]">
                        Câu {eq.order_index} ({eq.points} điểm)
                      </span>
                      <span className="text-xs text-slate-400">
                        Phiên bản {eq.snapshot.source_version_number}
                      </span>
                    </div>
                    {eq.snapshot.passage_text && (
                      <blockquote className="mt-2 rounded border-l-2 border-slate-300 bg-slate-50 p-2.5 text-xs italic text-slate-700">
                        {eq.snapshot.passage_text}
                      </blockquote>
                    )}
                    <p className="mt-2 font-medium text-slate-900">
                      {eq.snapshot.stem_html}
                    </p>
                    {eq.snapshot.options.length > 0 && (
                      <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
                        {eq.snapshot.options.map((opt) => (
                          <div
                            key={opt.option_key}
                            className={`rounded-lg border px-3 py-1.5 text-xs ${
                              showAnswers && opt.is_correct
                                ? "border-emerald-300 bg-emerald-50 font-semibold text-emerald-900"
                                : "border-slate-200 text-slate-700"
                            }`}
                          >
                            <strong>{opt.option_key}.</strong> {opt.content_html}
                            {opt.match_target_text &&
                              ` ↔ ${opt.match_target_text}`}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

