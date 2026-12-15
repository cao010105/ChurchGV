"use client";

import React, { useState } from "react";
import type { AiAnalyticsReport } from "@/modules/ai-core/agents/analytics-agent";
import type {
  LearningAssistantMode,
  LearningAssistantOutput,
} from "@/modules/ai-core/agents/learning-assistant-agent";
import type { AiUsageSummary } from "@/modules/ai-core/application/cost-manager";
import {
  AI_AGENT_LABELS,
  AI_FEEDBACK_LABELS,
  type AiAgentCode,
  type AiFeedbackRating,
} from "@/modules/ai-core/domain/types";
import { DIFFICULTY_LABELS } from "@/lib/question-labels";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  BarChart3,
  BookOpenCheck,
  MessageSquare,
  Send,
  ThumbsUp,
} from "lucide-react";

interface AnalyticsLearningPanelProps {
  usage: AiUsageSummary;
  onActivityRecorded?: () => void;
}

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  jobId?: string;
}

export function AnalyticsLearningPanel({
  usage,
  onActivityRecorded,
}: AnalyticsLearningPanelProps) {
  const [subTab, setSubTab] = useState<"analytics" | "learning" | "chat">(
    "analytics"
  );

  // Analytics state
  const [examTitle, setExamTitle] = useState("");
  const [scoresRaw, setScoresRaw] = useState("");
  const [report, setReport] = useState<AiAnalyticsReport | null>(null);

  // Learning Assistant state
  const [mode, setMode] = useState<LearningAssistantMode>("SUMMARIZE_LESSON");
  const [lessonText, setLessonText] = useState("");
  const [learningRes, setLearningRes] =
    useState<LearningAssistantOutput | null>(null);

  // Chat Copilot state
  const [chatInput, setChatInput] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: "Xin chào Giáo lý viên! Tôi là Trợ lý AI của CHURCH GV. Bạn có thể hỏi về cách soạn bài, tạo câu hỏi ôn tập, giải thích giáo lý hoặc hướng dẫn sử dụng hệ thống.",
    },
  ]);

  // Feedback state
  const [feedbackRating, setFeedbackRating] =
    useState<AiFeedbackRating>("ACCURATE");
  const [feedbackComment, setFeedbackComment] = useState("");
  const [feedbackSent, setFeedbackSent] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const parsedScores = scoresRaw
        .split(/[\s,;]+/)
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n >= 0);

      const res = await fetch("/api/ai/analyze-results", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          parsedScores.length > 0
            ? {
                scoreSample: {
                  examTitle: examTitle.trim() || "Bài kiểm tra",
                  maxScore: 10,
                  scores: parsedScores,
                },
              }
            : {}
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể phân tích dữ liệu.");
      } else {
        setReport(data.report);
        onActivityRecorded?.();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleLearningAssist(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedbackSent(false);
    setBusy(true);
    try {
      const res = await fetch("/api/ai/learning-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          content: lessonText,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể xử lý yêu cầu.");
      } else {
        setLearningRes(data.result);
        onActivityRecorded?.();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSendChat(e: React.FormEvent) {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    setError(null);
    setChatInput("");
    setMessages((prev) => [...prev, { role: "user", text }]);
    setBusy(true);
    try {
      const res = await fetch("/api/ai/learning-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "COPILOT_CHAT",
          content: text,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text: data.error ?? "Yêu cầu không thể thực hiện.",
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: "assistant",
            text: data.result.content,
            jobId: data.result.jobId,
          },
        ]);
        onActivityRecorded?.();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleSubmitFeedback(jobId: string, agentCode: AiAgentCode) {
    setBusy(true);
    try {
      const res = await fetch("/api/ai/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_id: jobId,
          agent_code: agentCode,
          rating: feedbackRating,
          comment: feedbackComment,
        }),
      });
      if (res.ok) {
        setFeedbackSent(true);
        setFeedbackComment("");
        onActivityRecorded?.();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={subTab === "analytics" ? "default" : "outline"}
          onClick={() => setSubTab("analytics")}
        >
          <BarChart3 className="h-4 w-4" />
          1. Phân tích Ngân hàng &amp; Chi phí AI
        </Button>
        <Button
          type="button"
          size="sm"
          variant={subTab === "learning" ? "default" : "outline"}
          onClick={() => setSubTab("learning")}
        >
          <BookOpenCheck className="h-4 w-4" />
          2. Trợ lý Giảng dạy &amp; Ôn tập
        </Button>
        <Button
          type="button"
          size="sm"
          variant={subTab === "chat" ? "default" : "outline"}
          onClick={() => setSubTab("chat")}
        >
          <MessageSquare className="h-4 w-4" />
          3. Hội thoại AI Copilot
        </Button>
      </div>

      {error && (
        <div className="rounded-[var(--radius-md)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-soft)] p-3 text-sm text-[var(--color-danger)]">
          {error}
        </div>
      )}

      {/* SUB-TAB 1: ANALYTICS & COST BREAKDOWN */}
      {subTab === "analytics" && (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Phân tích Ngân hàng Câu hỏi &amp; Kết quả Thi</CardTitle>
              <CardDescription>
                Tự động quét số liệu thực tế trong Ngân hàng câu hỏi và (tùy
                chọn) danh sách điểm kiểm tra để tìm lỗ hổng kiến thức. Tuyệt đối
                không gửi tên học sinh ra mô hình AI.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAnalyze} className="space-y-3">
                <div className="grid gap-3 md:grid-cols-2">
                  <Input
                    value={examTitle}
                    onChange={(e) => setExamTitle(e.target.value)}
                    placeholder="Tên bài kiểm tra (tùy chọn, VD: Kiểm tra 15p Chiên Con 1)"
                  />
                  <Input
                    value={scoresRaw}
                    onChange={(e) => setScoresRaw(e.target.value)}
                    placeholder="Nhập dãy điểm cách nhau bằng dấu phẩy (VD: 8, 7.5, 9, 6, 8.5)"
                  />
                </div>
                <Button type="submit" disabled={busy}>
                  <BarChart3 className="h-4 w-4" />
                  {busy ? "Đang phân tích..." : "Chạy Phân tích AI ngay"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {report && (
            <Card>
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
                <CardTitle>Báo cáo Phân tích AI</CardTitle>
                <Badge variant="navy">
                  Độ tin cậy:{" "}
                  {report.confidenceLevel === "HIGH"
                    ? "Cao"
                    : report.confidenceLevel === "MEDIUM"
                      ? "Trung bình"
                      : "Cơ bản (dữ liệu ít)"}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <p className="text-[var(--color-text-primary)]">
                  {report.overview}
                </p>

                <div className="flex flex-wrap gap-2 text-xs">
                  {(
                    Object.keys(report.bankMetrics.byDifficulty) as Array<
                      keyof typeof DIFFICULTY_LABELS
                    >
                  ).map((lvl) => (
                    <Badge key={lvl} variant="muted">
                      {DIFFICULTY_LABELS[lvl]}:{" "}
                      {report.bankMetrics.byDifficulty[lvl]} câu
                    </Badge>
                  ))}
                </div>

                {report.scoreMetrics && (
                  <div className="grid gap-3 sm:grid-cols-4 text-xs">
                    <div className="rounded-md border border-[var(--color-border)] p-3">
                      <div className="text-[var(--color-text-secondary)]">
                        Điểm trung bình
                      </div>
                      <div className="mt-0.5 text-lg font-bold text-[var(--color-primary)]">
                        {report.scoreMetrics.average}
                      </div>
                    </div>
                    <div className="rounded-md border border-[var(--color-border)] p-3">
                      <div className="text-[var(--color-text-secondary)]">
                        Cao nhất
                      </div>
                      <div className="mt-0.5 text-lg font-bold text-emerald-700">
                        {report.scoreMetrics.highest}
                      </div>
                    </div>
                    <div className="rounded-md border border-[var(--color-border)] p-3">
                      <div className="text-[var(--color-text-secondary)]">
                        Thấp nhất
                      </div>
                      <div className="mt-0.5 text-lg font-bold text-rose-700">
                        {report.scoreMetrics.lowest}
                      </div>
                    </div>
                    <div className="rounded-md border border-[var(--color-border)] p-3">
                      <div className="text-[var(--color-text-secondary)]">
                        Tỷ lệ đạt (≥ 50%)
                      </div>
                      <div className="mt-0.5 text-lg font-bold">
                        {report.scoreMetrics.passRatePercent}%
                      </div>
                    </div>
                  </div>
                )}

                {report.findings.length > 0 && (
                  <div className="space-y-1 text-xs">
                    <div className="font-semibold">Phát hiện chính:</div>
                    <ul className="list-disc space-y-0.5 pl-5 text-[var(--color-text-secondary)]">
                      {report.findings.map((f, i) => (
                        <li key={i}>{f}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {report.recommendations.length > 0 && (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                    <div className="font-semibold">Đề xuất cải thiện:</div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4">
                      {report.recommendations.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Cost Breakdown by Agent */}
          <Card>
            <CardHeader>
              <CardTitle>Chi phí &amp; Token theo từng Trợ lý AI</CardTitle>
            </CardHeader>
            <CardContent>
              {Object.keys(usage.byAgent).length === 0 ? (
                <p className="text-xs text-[var(--color-text-secondary)]">
                  Chưa có lượt sử dụng AI nào được ghi nhận.
                </p>
              ) : (
                <div className="divide-y divide-[var(--color-border)]/70 text-xs">
                  {Object.entries(usage.byAgent).map(([code, agg]) => (
                    <div
                      key={code}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                    >
                      <span className="font-medium">
                        {AI_AGENT_LABELS[code as AiAgentCode] ?? code}
                      </span>
                      <div className="flex items-center gap-3 text-[var(--color-text-secondary)]">
                        <span>{agg.requests} lượt</span>
                        <span>{agg.tokens.toLocaleString("vi-VN")} token</span>
                        <Badge variant="navy">${agg.costUsd.toFixed(5)}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* SUB-TAB 2: LEARNING ASSISTANT & FEEDBACK */}
      {subTab === "learning" && (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Trợ lý Giảng dạy &amp; Ôn tập Giáo lý</CardTitle>
              <CardDescription>
                Hỗ trợ giáo lý viên tóm tắt bài học, tạo thẻ ghi nhớ, bộ câu hỏi
                ôn tập và gợi ý hoạt động sinh hoạt lớp.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleLearningAssist} className="space-y-3">
                <select
                  value={mode}
                  onChange={(e) =>
                    setMode(e.target.value as LearningAssistantMode)
                  }
                  className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm md:w-80"
                >
                  <option value="SUMMARIZE_LESSON">Tóm tắt bài học</option>
                  <option value="FLASHCARDS">Tạo thẻ ghi nhớ (Flashcard)</option>
                  <option value="PRACTICE_SET">Tạo câu hỏi ôn tập tại lớp</option>
                  <option value="TEACHING_METHOD">
                    Gợi ý phương pháp giảng dạy &amp; sinh hoạt
                  </option>
                </select>

                <textarea
                  rows={4}
                  value={lessonText}
                  onChange={(e) => setLessonText(e.target.value)}
                  placeholder="Nhập chủ đề hoặc nội dung bài học giáo lý..."
                  required
                  className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm"
                />

                <Button type="submit" disabled={busy}>
                  <BookOpenCheck className="h-4 w-4" />
                  {busy ? "Đang soạn tài liệu..." : "Tạo tài liệu hỗ trợ"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {learningRes && (
            <Card>
              <CardHeader>
                <CardTitle>Kết quả Hỗ trợ Giảng dạy</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="whitespace-pre-wrap leading-relaxed">
                  {learningRes.content}
                </div>

                {learningRes.flashcards && learningRes.flashcards.length > 0 && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {learningRes.flashcards.map((fc, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs"
                      >
                        <div className="font-semibold text-[var(--color-primary)]">
                          Thẻ {idx + 1}: {fc.front}
                        </div>
                        <div className="mt-1.5 text-[var(--color-text-primary)]">
                          {fc.back}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Teacher Feedback Box */}
                <div className="rounded-lg border border-[var(--color-border)] p-3 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <ThumbsUp className="h-3.5 w-3.5 text-[var(--color-primary)]" />
                    Đánh giá chất lượng câu trả lời (chỉ dùng cải thiện hệ thống)
                  </div>
                  {feedbackSent ? (
                    <p className="mt-1.5 text-emerald-700">
                      Cảm ơn bạn đã gửi phản hồi!
                    </p>
                  ) : (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <select
                        value={feedbackRating}
                        onChange={(e) =>
                          setFeedbackRating(e.target.value as AiFeedbackRating)
                        }
                        className="h-8 rounded-md border border-[var(--color-border)] bg-[var(--color-surface)] px-2 text-xs"
                      >
                        {(
                          Object.keys(AI_FEEDBACK_LABELS) as AiFeedbackRating[]
                        ).map((k) => (
                          <option key={k} value={k}>
                            {AI_FEEDBACK_LABELS[k]}
                          </option>
                        ))}
                      </select>
                      <Input
                        value={feedbackComment}
                        onChange={(e) => setFeedbackComment(e.target.value)}
                        placeholder="Góp ý ngắn (tùy chọn)..."
                        className="h-8 flex-1 text-xs"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          handleSubmitFeedback(
                            learningRes.jobId,
                            "LEARNING_ASSISTANT"
                          )
                        }
                      >
                        Gửi phản hồi
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* SUB-TAB 3: AI CHAT COPILOT */}
      {subTab === "chat" && (
        <Card>
          <CardHeader>
            <CardTitle>Hội thoại với Trợ lý AI Copilot</CardTitle>
            <CardDescription>
              Trợ lý luôn tôn trọng phân quyền của bạn, không tự phê duyệt QL-01
              và không tiết lộ đề thi chưa phát hành.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="max-h-96 space-y-3 overflow-y-auto rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-4">
              {messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`flex ${
                    m.role === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] whitespace-pre-wrap rounded-xl px-3.5 py-2.5 text-sm ${
                      m.role === "user"
                        ? "bg-[var(--color-primary)] text-white"
                        : "border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-primary)]"
                    }`}
                  >
                    {m.text}
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleSendChat} className="flex gap-2">
              <Input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Nhập câu hỏi gửi Trợ lý AI..."
                disabled={busy}
              />
              <Button type="submit" disabled={busy || !chatInput.trim()}>
                <Send className="h-4 w-4" />
                Gửi
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

