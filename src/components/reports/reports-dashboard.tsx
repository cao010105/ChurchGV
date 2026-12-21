"use client";

import React, { useState } from "react";
import type { SystemReportBundle } from "@/modules/reports/application/report-service";
import { DIFFICULTY_LABELS } from "@/lib/question-labels";
import { formatDifficultyLabel } from "@/lib/ui/labels";
import { Button } from "@/components/ui/button";
import { GuidePanel } from "@/components/shared/guide-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Download, Sparkles, AlertTriangle } from "lucide-react";

export function ReportsDashboard({
  report,
  canExport,
}: {
  report: SystemReportBundle;
  canExport: boolean;
}) {
  const [outlineText, setOutlineText] = useState("");
  const [aiResult, setAiResult] = useState<{
    provider: string;
    summary: string;
    suggestedTopics: string[];
    suggestedMatrixRatios: Record<string, number>;
    disclaimer: string;
  } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  async function runOutlineAi() {
    if (!outlineText.trim()) return;
    setAiLoading(true);
    try {
      const res = await fetch("/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          task: "analyze_outline",
          payload: { outlineText },
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setAiResult(data.result);
      }
    } finally {
      setAiLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Báo cáo &amp; Trợ lý AI Phân tích
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Thống kê toàn diện 8 nhóm chỉ số ngân hàng câu hỏi, tiến độ phê duyệt,
            đề thi và hỗ trợ AI phân tích đề cương (AI không tự duyệt hay ghi
            vào ngân hàng chính thức).
          </p>
        </div>

        {canExport && (
          <a href="/api/reports?format=xlsx">
            <Button>
              <Download className="h-4 w-4" />
              Xuất Báo cáo Excel (.xlsx)
            </Button>
          </a>
        )}
      </div>

      <GuidePanel {...PAGE_GUIDES.reports} />

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="pt-5">
            <div className="text-xs uppercase text-slate-500">Tổng câu hỏi</div>
            <div className="mt-1 text-2xl font-bold text-slate-900">
              {report.summary.totalQuestions}
            </div>
            <div className="text-xs text-emerald-700">
              Đã duyệt chính thức: {report.summary.approvedQuestions}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="text-xs uppercase text-slate-500">
              Tiến độ phê duyệt
            </div>
            <div className="mt-1 text-2xl font-bold text-amber-700">
              {report.approvalProgress.pendingStep1 +
                report.approvalProgress.pendingPriestStep2}
            </div>
            <div className="text-xs text-slate-500">
              Chờ Cha bước 2: {report.approvalProgress.pendingPriestStep2}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="text-xs uppercase text-slate-500">
              Tổng số Đề thi
            </div>
            <div className="mt-1 text-2xl font-bold text-[#1e3a5f]">
              {report.summary.totalExams}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-5">
            <div className="text-xs uppercase text-slate-500">
              Ô Ma trận còn thiếu câu
            </div>
            <div className="mt-1 text-2xl font-bold text-rose-700">
              {report.matrixShortfalls.length}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Detailed Reports Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Câu hỏi theo Ngành / Lớp</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100 text-sm">
            {report.byClass.map((c) => (
              <div key={c.name} className="flex items-center justify-between py-2">
                <span>{c.name}</span>
                <span className="text-xs">
                  <strong>{c.approved}</strong> duyệt / {c.total} tổng
                </span>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Phân bổ theo 4 Mức độ khó</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {report.byDifficulty.map((d) => (
              <div key={d.level} className="flex items-center justify-between py-1">
                <span>{DIFFICULTY_LABELS[d.level]}</span>
                <Badge variant="navy">{d.count} câu</Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Hoạt động đóng góp Giáo viên / Huynh trưởng</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100 text-sm">
            {report.teacherActivity.length === 0 ? (
              <p className="text-slate-500">Chưa có dữ liệu đóng góp câu hỏi.</p>
            ) : (
              report.teacherActivity.map((t) => (
                <div key={t.email} className="flex items-center justify-between py-2">
                  <div>
                    <div className="font-medium text-slate-900">{t.name}</div>
                    <div className="text-xs text-slate-500">{t.email}</div>
                  </div>
                  <Badge variant="success">
                    {t.approvedCount}/{t.createdCount} đã duyệt
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Ngân hàng câu hỏi còn thiếu so với Ma trận</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {report.matrixShortfalls.length === 0 ? (
              <p className="text-emerald-700">
                Tất cả các ma trận hiện tại đều đủ câu hỏi đã phê duyệt.
              </p>
            ) : (
              report.matrixShortfalls.map((s, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50/60 p-2.5 text-rose-900"
                >
                  <span>
                    <strong>{s.blueprintTitle}</strong> - {s.topicName} (
                    {DIFFICULTY_LABELS[s.difficulty]})
                  </span>
                  <Badge variant="danger">Thiếu {s.missing} câu</Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Safe AI Outline & Matrix Assistant */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-600" />
            Trợ lý AI Phân tích Đề cương &amp; Gợi ý Ma trận
          </CardTitle>
          <CardDescription>
            Dán nội dung đề cương ôn tập để AI tóm tắt, gợi ý phân chia chủ đề
            và tỷ lệ mức độ. Kết quả chỉ để tham khảo, người dùng tự xác nhận
            trước khi lưu.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <textarea
            rows={4}
            value={outlineText}
            onChange={(e) => setOutlineText(e.target.value)}
            placeholder="Dán nội dung các bài học / đề cương ôn tập vào đây..."
            className="w-full rounded-lg border border-slate-300 p-3 text-sm"
          />
          <Button
            type="button"
            disabled={aiLoading || !outlineText.trim()}
            onClick={runOutlineAi}
          >
            <Sparkles className="h-4 w-4" />
            {aiLoading ? "Đang phân tích..." : "Phân tích đề cương bằng AI"}
          </Button>

          {aiResult && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-900">
                  Kết quả gợi ý
                </span>
                <Badge variant="muted">Trợ lý AI</Badge>
              </div>
              <p className="text-slate-700">{aiResult.summary}</p>
              {aiResult.suggestedTopics.length > 0 && (
                <div>
                  <div className="text-xs font-semibold uppercase text-slate-500">
                    Chủ đề đề xuất:
                  </div>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-slate-700">
                    {aiResult.suggestedTopics.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex flex-wrap gap-2 text-xs">
                {Object.entries(aiResult.suggestedMatrixRatios).map(([k, v]) => (
                  <Badge key={k} variant="navy">
                    {formatDifficultyLabel(k)}: {v}%
                  </Badge>
                ))}
              </div>
              <div className="flex items-start gap-1.5 text-xs text-amber-800">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>{aiResult.disclaimer}</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

