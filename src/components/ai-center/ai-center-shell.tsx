"use client";

import React, { useState } from "react";
import {
  AI_AGENTS_CATALOG,
  AI_AGENT_LABELS,
  type AiAgentCode,
  type AiAuditLogRecord,
  type AiPromptRecord,
  type AiRuntimeSettings,
} from "@/modules/ai-core/domain/types";
import type { AiUsageSummary } from "@/modules/ai-core/application/cost-manager";
import type {
  AgentHealthResult,
  AgentHealthStatus,
  SystemHealthReport,
} from "@/modules/ai-core/application/health-service";
import type {
  ClassRecord,
  LessonRecord,
  SubjectRecord,
  TopicRecord,
} from "@/types/domain";
import { QuestionIntelligencePanel } from "./question-intelligence-panel";
import { KnowledgeRagPanel } from "./knowledge-rag-panel";
import { ExamBuilderPanel } from "./exam-builder-panel";
import { AnalyticsLearningPanel } from "./analytics-learning-panel";
import type { AiDocumentRecord } from "@/modules/ai-core/domain/types";
import { PageHeader } from "@/components/ui/page-header";
import { GuidePanel } from "@/components/shared/guide-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";
import { StatCard } from "@/components/ui/stat-card";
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
  DEFAULT_PAGE_SIZE,
  Pagination,
  paginateItems,
} from "@/components/ui/pagination";
import {
  Sparkles,
  ShieldCheck,
  Activity,
  DollarSign,
  Cpu,
  Sliders,
  FileCode2,
  ScrollText,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
} from "lucide-react";

interface AiDashboardPayload {
  providerConfigured: boolean;
  settings: AiRuntimeSettings;
  stats: {
    totalJobs: number;
    completedJobs: number;
    failedJobs: number;
    blockedCount: number;
    totalTokens: number;
    todayCostUsd: number;
    monthCostUsd: number;
    feedbackCount: number;
  };
  agents: Array<{
    code: AiAgentCode;
    name: string;
    description: string;
    phase: number;
    ready: boolean;
    enabled: boolean;
  }>;
  recentAudits: AiAuditLogRecord[];
  usage: AiUsageSummary;
}

interface AiCenterShellProps {
  initialDashboard: AiDashboardPayload;
  initialPrompts: AiPromptRecord[];
  initialDocuments: AiDocumentRecord[];
  classes: ClassRecord[];
  subjects: SubjectRecord[];
  lessons: LessonRecord[];
  topics: TopicRecord[];
  canManage: boolean;
  canViewAudit: boolean;
  canCreateAi: boolean;
  canCreateKnowledge: boolean;
  canApproveKnowledge: boolean;
}

type TabKey =
  | "overview"
  | "question-ai"
  | "knowledge-ai"
  | "exam-ai"
  | "analytics-ai"
  | "settings"
  | "prompts"
  | "audit";

const AI_AUDIT_STATUS_META: Record<
  AiAuditLogRecord["status"],
  { label: string; variant: "success" | "warning" | "danger" }
> = {
  SUCCESS: { label: "Thành công", variant: "success" },
  BLOCKED: { label: "Đã chặn bảo vệ", variant: "warning" },
  FAILED: { label: "Thất bại", variant: "danger" },
};

const AI_ACTION_LABELS: Record<string, string> = {
  AI_SETTINGS_UPDATE: "Cập nhật cấu hình AI",
  PROMPT_CREATE_VERSION: "Tạo phiên bản chỉ thị mới",
  PROMPT_ACTIVATE_VERSION: "Kích hoạt phiên bản chỉ thị",
  GENERATE_QUESTIONS: "Tạo câu hỏi bằng AI",
  REVIEW_QUESTION: "Kiểm tra chất lượng câu hỏi",
  DETECT_DUPLICATES: "Kiểm tra trùng lặp câu hỏi",
  CLASSIFY_QUESTION: "Phân loại câu hỏi tự động",
  DOCUMENT_INGEST: "Đọc & nạp tài liệu Kho Tri thức",
  DOCUMENT_APPROVE: "Phê duyệt tài liệu Kho Tri thức",
  DOCUMENT_REJECT: "Từ chối tài liệu Kho Tri thức",
  DOCUMENT_ARCHIVE: "Lưu trữ tài liệu Kho Tri thức",
  BIBLE_ASSISTANT: "Tra cứu Kinh Thánh & Giáo lý (RAG)",
  BIBLE_ASSISTANT_REFUSED_NO_SOURCE: "Từ chối trả lời do thiếu nguồn duyệt",
  CREATE_BLUEPRINT: "Đề xuất Ma trận Đề thi AI",
  BUILD_EXAM: "Tạo Đề thi Thông minh (A/B/C/D)",
  ANALYZE_RESULTS: "Phân tích Ngân hàng & Kết quả Thi",
  SUMMARIZE_LESSON: "Tóm tắt bài học bằng AI",
  FLASHCARDS: "Tạo thẻ ghi nhớ ôn tập",
  PRACTICE_SET: "Tạo câu hỏi ôn tập tại lớp",
  TEACHING_METHOD: "Gợi ý phương pháp giảng dạy",
  COPILOT_CHAT: "Hội thoại Trợ lý AI Copilot",
  LEARNING_ASSISTANT_BLOCKED_LEAK: "Chặn yêu cầu tiết lộ đề thi chưa phát hành",
};

export function AiCenterShell({
  initialDashboard,
  initialPrompts,
  initialDocuments,
  classes,
  subjects,
  lessons,
  topics,
  canManage,
  canViewAudit,
  canCreateAi,
  canCreateKnowledge,
  canApproveKnowledge,
}: AiCenterShellProps) {
  const [tab, setTab] = useState<TabKey>("overview");
  const [dashboard, setDashboard] = useState(initialDashboard);
  const [prompts, setPrompts] = useState(initialPrompts);
  const [auditPage, setAuditPage] = useState(1);

  // Settings form state
  const [provider, setProvider] = useState(initialDashboard.settings.provider);
  const [model, setModel] = useState(initialDashboard.settings.model);
  const [dailyCostLimit, setDailyCostLimit] = useState(
    String(initialDashboard.settings.dailyCostLimitUsd)
  );
  const [monthlyCostLimit, setMonthlyCostLimit] = useState(
    String(initialDashboard.settings.monthlyCostLimitUsd)
  );
  const [dailyReqPerUser, setDailyReqPerUser] = useState(
    String(initialDashboard.settings.dailyRequestsPerUser)
  );
  const [enabledAgents, setEnabledAgents] = useState<Record<AiAgentCode, boolean>>(
    initialDashboard.settings.enabledAgents
  );

  // New prompt form state
  const [promptAgent, setPromptAgent] = useState<AiAgentCode>("QUESTION_CREATOR");
  const [promptName, setPromptName] = useState("");
  const [systemInstruction, setSystemInstruction] = useState("");
  const [agentInstruction, setAgentInstruction] = useState("");
  const [testNotes, setTestNotes] = useState("");
  const [activateImmediately, setActivateImmediately] = useState(false);

  const [saving, setSaving] = useState(false);
  const [testingAll, setTestingAll] = useState(false);
  const [testingAgent, setTestingAgent] = useState<AiAgentCode | null>(null);
  const [agentHealthMap, setAgentHealthMap] = useState<
    Partial<Record<AiAgentCode, AgentHealthResult>>
  >({});
  const [systemReport, setSystemReport] = useState<SystemHealthReport | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleCheckAllSystem() {
    setError(null);
    setSuccess(null);
    setTestingAll(true);
    try {
      const res = await fetch("/api/ai/health-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể kiểm tra toàn bộ hệ thống AI.");
        return;
      }
      const report: SystemHealthReport = data.report;
      setSystemReport(report);
      const nextMap: Partial<Record<AiAgentCode, AgentHealthResult>> = {};
      for (const a of report.agents) {
        nextMap[a.agentCode] = a;
      }
      setAgentHealthMap(nextMap);
      if (report.overallStatus === "READY") {
        setSuccess(
          `Kiểm tra toàn bộ thành công: ${report.readyCount}/${report.totalAgents} Trợ lý AI sẵn sàng (${report.model}, ${report.latencyMs}ms).`
        );
      } else {
        setError(
          `Trạng thái hệ thống AI: ${report.overallStatus} (${report.readyCount}/${report.totalAgents} Trợ lý sẵn sàng).`
        );
      }
    } finally {
      setTestingAll(false);
    }
  }

  async function handleCheckSingleAgent(agentCode: AiAgentCode) {
    setError(null);
    setTestingAgent(agentCode);
    try {
      const res = await fetch("/api/ai/health-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ agentCode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? `Kiểm tra ${AI_AGENT_LABELS[agentCode]} thất bại.`);
        return;
      }
      const result: AgentHealthResult = data.result;
      setAgentHealthMap((prev) => ({ ...prev, [agentCode]: result }));
    } finally {
      setTestingAgent(null);
    }
  }

  function resolveAgentDisplayStatus(
    agentCode: AiAgentCode,
    enabled: boolean
  ): AgentHealthStatus | "TESTING" {
    if (testingAll || testingAgent === agentCode) return "TESTING";
    const tested = agentHealthMap[agentCode];
    if (tested) return tested.status;
    if (!enabled) return "DISABLED";
    if (!dashboard.providerConfigured) return "NOT_CONFIGURED";
    return "ACTIVE";
  }

  const pagedAudits = paginateItems(
    dashboard.recentAudits,
    auditPage,
    DEFAULT_PAGE_SIZE
  );

  async function refreshAll() {
    const res = await fetch("/api/ai/dashboard");
    if (res.ok) {
      const data = await res.json();
      setDashboard(data.dashboard);
    }
    if (canManage) {
      const pRes = await fetch("/api/ai/prompts");
      if (pRes.ok) {
        const pData = await pRes.json();
        setPrompts(pData.prompts);
      }
    }
  }

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const res = await fetch("/api/ai/config", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider,
          model,
          dailyCostLimitUsd: Number(dailyCostLimit),
          monthlyCostLimitUsd: Number(monthlyCostLimit),
          dailyRequestsPerUser: Number(dailyReqPerUser),
          enabledAgents,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể lưu cấu hình AI.");
      } else {
        setSuccess("Đã lưu cấu hình AI và hạn mức chi phí thành công.");
        await refreshAll();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleCreatePrompt(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const res = await fetch("/api/ai/prompts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agent_code: promptAgent,
          name: promptName,
          system_instruction: systemInstruction,
          agent_instruction: agentInstruction,
          test_notes: testNotes,
          activate: activateImmediately,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          data.details?.[0]?.message ??
            data.error ??
            "Không thể tạo phiên bản chỉ thị mới."
        );
      } else {
        setPromptName("");
        setSystemInstruction("");
        setAgentInstruction("");
        setTestNotes("");
        setSuccess(
          `Đã tạo phiên bản ${data.prompt.version} cho ${AI_AGENT_LABELS[promptAgent]}.`
        );
        await refreshAll();
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleActivatePrompt(promptId: string) {
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const res = await fetch("/api/ai/prompts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ promptId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể kích hoạt phiên bản chỉ thị.");
      } else {
        setSuccess("Đã kích hoạt phiên bản chỉ thị được chọn.");
        await refreshAll();
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Trung tâm Trí tuệ Nhân tạo"
        description="Hệ thống trợ lý AI chuyên biệt cho Ban Giáo Lý - hỗ trợ soạn thảo, rà soát và tra cứu, luôn tuân thủ nghiêm ngặt quy trình phê duyệt."
        actions={
          <Badge variant={dashboard.providerConfigured ? "success" : "warning"}>
            {dashboard.providerConfigured
              ? "Đã kết nối Gemini AI"
              : "Chế độ dự phòng nội bộ (chưa gắn khóa Gemini)"}
          </Badge>
        }
      />

      <GuidePanel {...PAGE_GUIDES.aiCenter} />

      {/* Governance Notice */}
      <div className="flex items-start gap-3 rounded-[var(--radius-lg)] border border-[var(--color-primary)]/20 bg-[var(--color-primary-soft)]/50 p-4 text-xs text-[var(--color-text-primary)]">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]" />
        <p className="leading-relaxed">
          <strong>Nguyên tắc kiểm soát phê duyệt:</strong> Trợ lý AI chỉ đóng vai trò
          hỗ trợ gợi ý và lưu bản nháp. AI <strong>tuyệt đối không</strong> tự
          phê duyệt câu hỏi chính thức, không sửa dữ liệu đã duyệt và không thay
          thế thẩm quyền kiểm duyệt giáo lý của Cha và Ban Giáo Lý.
        </p>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[var(--color-border)] pb-3">
        <Button
          type="button"
          size="sm"
          variant={tab === "overview" ? "default" : "outline"}
          onClick={() => setTab("overview")}
        >
          <Sparkles className="h-4 w-4" />
          Tổng quan &amp; 8 Trợ lý AI
        </Button>
        {canCreateAi && (
          <Button
            type="button"
            size="sm"
            variant={tab === "question-ai" ? "default" : "outline"}
            onClick={() => setTab("question-ai")}
          >
            <Cpu className="h-4 w-4" />
            Soạn &amp; Kiểm tra Câu hỏi AI
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant={tab === "knowledge-ai" ? "default" : "outline"}
          onClick={() => setTab("knowledge-ai")}
        >
          <ShieldCheck className="h-4 w-4" />
          Kho Tri thức &amp; Kinh Thánh AI
        </Button>
        {canCreateAi && (
          <Button
            type="button"
            size="sm"
            variant={tab === "exam-ai" ? "default" : "outline"}
            onClick={() => setTab("exam-ai")}
          >
            <Activity className="h-4 w-4" />
            Xây dựng Đề thi AI
          </Button>
        )}
        <Button
          type="button"
          size="sm"
          variant={tab === "analytics-ai" ? "default" : "outline"}
          onClick={() => setTab("analytics-ai")}
        >
          <DollarSign className="h-4 w-4" />
          Phân tích &amp; Giảng dạy AI
        </Button>
        {canManage && (
          <Button
            type="button"
            size="sm"
            variant={tab === "settings" ? "default" : "outline"}
            onClick={() => setTab("settings")}
          >
            <Sliders className="h-4 w-4" />
            Cấu hình &amp; Hạn mức
          </Button>
        )}
        {canManage && (
          <Button
            type="button"
            size="sm"
            variant={tab === "prompts" ? "default" : "outline"}
            onClick={() => setTab("prompts")}
          >
            <FileCode2 className="h-4 w-4" />
            Quản lý Chỉ thị (Prompt)
          </Button>
        )}
        {canViewAudit && (
          <Button
            type="button"
            size="sm"
            variant={tab === "audit" ? "default" : "outline"}
            onClick={() => setTab("audit")}
          >
            <ScrollText className="h-4 w-4" />
            Nhật ký &amp; Chi phí AI
          </Button>
        )}
      </div>

      {error && (
        <div className="rounded-[var(--radius-md)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-soft)] p-3 text-sm text-[var(--color-danger)]">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-[var(--radius-md)] border border-[var(--color-success)]/30 bg-[var(--color-success-soft)] p-3 text-sm text-[var(--color-success)]">
          {success}
        </div>
      )}

      {/* TAB 1: OVERVIEW */}
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Tổng tác vụ AI"
              value={dashboard.stats.totalJobs}
              subtext={
                dashboard.stats.totalJobs > 0
                  ? `${dashboard.stats.completedJobs} thành công (${Math.round((dashboard.stats.completedJobs / dashboard.stats.totalJobs) * 100)}%) - ${dashboard.stats.failedJobs} lỗi`
                  : "Chưa có tác vụ AI nào"
              }
              icon={<Activity className="h-5 w-5" />}
              tone="primary"
            />
            <StatCard
              label="Lượt chặn bảo vệ"
              value={dashboard.stats.blockedCount}
              subtext="Chặn vượt quyền & tiêm lệnh"
              icon={<ShieldCheck className="h-5 w-5" />}
              tone="success"
            />
            <StatCard
              label="Tổng Token xử lý"
              value={dashboard.stats.totalTokens.toLocaleString("vi-VN")}
              subtext={`Vào: ${dashboard.usage.totalInputTokens.toLocaleString("vi-VN")} - Ra: ${dashboard.usage.totalOutputTokens.toLocaleString("vi-VN")} (${dashboard.settings.model})`}
              icon={<Cpu className="h-5 w-5" />}
              tone="neutral"
            />
            <StatCard
              label="Chi phí ước tính tháng này"
              value={`$${dashboard.stats.monthCostUsd.toFixed(4)}`}
              subtext={
                dashboard.settings.monthlyCostLimitUsd > 0
                  ? `Hạn mức: $${dashboard.settings.monthlyCostLimitUsd}/tháng`
                  : "Chưa cấu hình hạn mức"
              }
              icon={<DollarSign className="h-5 w-5" />}
              tone="warning"
            />
          </div>

          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
              <div>
                <CardTitle>Hệ sinh thái 8 Trợ lý AI Chuyên biệt</CardTitle>
                <CardDescription>
                  Trạng thái READY chỉ hiển thị khi kiểm tra kết nối và phản hồi mô hình thành công thực tế.
                  {systemReport && (
                    <span className="ml-2 font-medium text-[var(--color-primary)]">
                      Lần kiểm tra gần nhất: {systemReport.readyCount}/{systemReport.totalAgents} sẵn sàng ({systemReport.model})
                    </span>
                  )}
                </CardDescription>
              </div>
              <Button
                type="button"
                size="sm"
                disabled={testingAll}
                onClick={handleCheckAllSystem}
              >
                <Activity className="h-4 w-4" />
                {testingAll
                  ? "Đang kiểm tra toàn bộ..."
                  : "KIỂM TRA TOÀN BỘ HỆ THỐNG AI"}
              </Button>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2">
                {dashboard.agents.map((agent, idx) => {
                  const status = resolveAgentDisplayStatus(agent.code, agent.enabled);
                  const tested = agentHealthMap[agent.code];
                  const badgeVariant =
                    status === "READY"
                      ? "success"
                      : status === "ACTIVE"
                        ? "navy"
                        : status === "DEGRADED" || status === "NOT_CONFIGURED" || status === "TESTING"
                          ? "warning"
                          : status === "ERROR"
                            ? "danger"
                            : "muted";
                  const statusLabel =
                    status === "READY"
                      ? "READY - Sẵn sàng"
                      : status === "ACTIVE"
                        ? "ACTIVE - Chưa kiểm tra"
                        : status === "DEGRADED"
                          ? "DEGRADED - Chập chờn"
                          : status === "ERROR"
                            ? "ERROR - Lỗi"
                            : status === "NOT_CONFIGURED"
                              ? "NOT_CONFIGURED - Thiếu API Key"
                              : status === "TESTING"
                                ? "TESTING - Đang kiểm tra..."
                                : "DISABLED - Đã tắt";

                  return (
                    <div
                      key={agent.code}
                      className="flex flex-col justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                            {idx + 1}. {agent.name}
                          </span>
                          <Badge variant={badgeVariant}>{statusLabel}</Badge>
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
                          {agent.description}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)]/70 pt-2.5 text-[11px]">
                        <div className="text-[var(--color-text-secondary)]">
                          {tested ? (
                            <span className={tested.ok ? "text-emerald-700 dark:text-emerald-400" : "text-rose-700 dark:text-rose-400"}>
                              {tested.ok
                                ? `${tested.model} - ${tested.latencyMs}ms - ${tested.inputTokens + tested.outputTokens} tokens`
                                : `${tested.errorCode ?? "ERROR"}: ${tested.message}`}
                            </span>
                          ) : (
                            <span>Chưa chạy kiểm tra thực tế</span>
                          )}
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={testingAll || testingAgent === agent.code}
                          onClick={() => handleCheckSingleAgent(agent.code)}
                        >
                          {testingAgent === agent.code
                            ? "Đang thử..."
                            : "Kiểm tra hoạt động"}
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB: QUESTION INTELLIGENCE (PHASE 2) */}
      {tab === "question-ai" && canCreateAi && (
        <QuestionIntelligencePanel
          classes={classes}
          subjects={subjects}
          lessons={lessons}
          topics={topics}
          onActivityRecorded={refreshAll}
        />
      )}

      {/* TAB: KNOWLEDGE INTELLIGENCE & BIBLE RAG (PHASE 3) */}
      {tab === "knowledge-ai" && (
        <KnowledgeRagPanel
          initialDocuments={initialDocuments}
          canCreateKnowledge={canCreateKnowledge}
          canApproveKnowledge={canApproveKnowledge}
          onActivityRecorded={refreshAll}
        />
      )}

      {/* TAB: EXAM INTELLIGENCE (PHASE 4) */}
      {tab === "exam-ai" && canCreateAi && (
        <ExamBuilderPanel
          classes={classes}
          subjects={subjects}
          onActivityRecorded={refreshAll}
        />
      )}

      {/* TAB: ANALYTICS & LEARNING ASSISTANT (PHASE 5) */}
      {tab === "analytics-ai" && (
        <AnalyticsLearningPanel
          usage={dashboard.usage}
          onActivityRecorded={refreshAll}
        />
      )}

      {/* TAB 2: SETTINGS & QUOTA */}
      {tab === "settings" && canManage && (
        <Card>
          <CardHeader>
            <CardTitle>Cấu hình Mô hình AI &amp; Hạn mức Chi phí</CardTitle>
            <CardDescription>
              Khóa bí mật Gemini API chỉ được lưu ở biến môi trường máy chủ và
              không bao giờ hiển thị trên trình duyệt.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveSettings} className="space-y-5">
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-text-primary)]">
                    Nhà cung cấp AI chính
                  </label>
                  <select
                    value={provider}
                    onChange={(e) => setProvider(e.target.value)}
                    className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
                  >
                    <option value="gemini">Google Gemini (Khuyên dùng)</option>
                    <option value="fallback">Chế độ dự phòng nội bộ</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-text-primary)]">
                    Mô hình Gemini
                  </label>
                  <select
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
                  >
                    <option value="gemini-4-hydrogen">
                      Gemini 4 Hydrogen (Khuyên dùng - Tương thích API key hiện tại)
                    </option>
                    <option value="gemini-4-neon">
                      Gemini 4 Neon (Tốc độ cao)
                    </option>
                    <option value="gemini-4-carbon">
                      Gemini 4 Carbon (Suy luận chuyên sâu)
                    </option>
                    <option value="gemini-flash-latest">
                      Gemini Flash Latest (Tự động chọn bản mới nhất)
                    </option>
                    <option value="gemini-2.5-flash">
                      Gemini 2.5 Flash
                    </option>
                    <option value="gemini-2.5-flash-lite">
                      Gemini 2.5 Flash Lite
                    </option>
                    <option value="gemini-2.5-pro">
                      Gemini 2.5 Pro
                    </option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-text-primary)]">
                    Giới hạn chi phí mỗi ngày (USD)
                  </label>
                  <Input
                    type="number"
                    step="0.5"
                    min="0"
                    value={dailyCostLimit}
                    onChange={(e) => setDailyCostLimit(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-text-primary)]">
                    Giới hạn chi phí mỗi tháng (USD)
                  </label>
                  <Input
                    type="number"
                    step="1"
                    min="0"
                    value={monthlyCostLimit}
                    onChange={(e) => setMonthlyCostLimit(e.target.value)}
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-text-primary)]">
                    Số lượt yêu cầu AI tối đa / người dùng / ngày
                  </label>
                  <Input
                    type="number"
                    min="1"
                    value={dailyReqPerUser}
                    onChange={(e) => setDailyReqPerUser(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-semibold text-[var(--color-text-primary)]">
                  Bật / tắt từng Trợ lý AI
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {AI_AGENTS_CATALOG.map((a) => (
                    <label
                      key={a.code}
                      className="flex cursor-pointer items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] px-3 py-2.5 text-sm"
                    >
                      <span>{a.name}</span>
                      <input
                        type="checkbox"
                        checked={enabledAgents[a.code] !== false}
                        onChange={(e) =>
                          setEnabledAgents((prev) => ({
                            ...prev,
                            [a.code]: e.target.checked,
                          }))
                        }
                        className="h-4 w-4 accent-[var(--color-primary)]"
                      />
                    </label>
                  ))}
                </div>
              </div>

              <Button type="submit" disabled={saving}>
                {saving ? "Đang lưu..." : "Lưu cấu hình AI"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* TAB 3: PROMPT MANAGER */}
      {tab === "prompts" && canManage && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Tạo phiên bản Chỉ thị (Prompt) mới</CardTitle>
              <CardDescription>
                Mỗi thay đổi tạo ra phiên bản mới để kiểm thử an toàn và hỗ trợ
                khôi phục phiên bản cũ bất cứ lúc nào.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreatePrompt} className="space-y-4">
                <div className="grid gap-3 md:grid-cols-2">
                  <select
                    value={promptAgent}
                    onChange={(e) =>
                      setPromptAgent(e.target.value as AiAgentCode)
                    }
                    className="h-10 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
                  >
                    {AI_AGENTS_CATALOG.map((a) => (
                      <option key={a.code} value={a.code}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                  <Input
                    value={promptName}
                    onChange={(e) => setPromptName(e.target.value)}
                    placeholder="Tên phiên bản chỉ thị (VD: Chuẩn hóa câu hỏi Giáo lý v2)"
                    required
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-text-primary)]">
                    Chỉ thị hệ thống cốt lõi (System Instruction)
                  </label>
                  <textarea
                    rows={3}
                    value={systemInstruction}
                    onChange={(e) => setSystemInstruction(e.target.value)}
                    placeholder="Quy tắc bất biến về vai trò, bảo mật và tuân thủ quy trình phê duyệt..."
                    required
                    className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--color-text-primary)]">
                    Chỉ thị chuyên môn của Trợ lý (Agent Instruction)
                  </label>
                  <textarea
                    rows={3}
                    value={agentInstruction}
                    onChange={(e) => setAgentInstruction(e.target.value)}
                    placeholder="Hướng dẫn chi tiết cách Trợ lý xử lý và trình bày kết quả..."
                    required
                    className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs text-[var(--color-text-secondary)]">
                    <input
                      type="checkbox"
                      checked={activateImmediately}
                      onChange={(e) => setActivateImmediately(e.target.checked)}
                      className="h-4 w-4 accent-[var(--color-primary)]"
                    />
                    Kích hoạt ngay sau khi lưu (thay thế phiên bản đang chạy)
                  </label>
                  <Button type="submit" disabled={saving}>
                    {saving ? "Đang lưu..." : "Lưu phiên bản mới"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Danh sách Phiên bản Chỉ thị ({prompts.length})</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-[var(--color-border)]/70">
              {prompts.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-start justify-between gap-3 py-3.5"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                        {p.name}
                      </span>
                      <Badge variant="navy">{AI_AGENT_LABELS[p.agent_code]}</Badge>
                      <Badge variant="muted">Phiên bản {p.version}</Badge>
                      <Badge
                        variant={
                          p.status === "ACTIVE"
                            ? "success"
                            : p.status === "DRAFT"
                              ? "warning"
                              : "muted"
                        }
                      >
                        {p.status === "ACTIVE"
                          ? "Đang áp dụng"
                          : p.status === "DRAFT"
                            ? "Bản nháp"
                            : "Đã lưu trữ"}
                      </Badge>
                    </div>
                    <p className="text-xs text-[var(--color-text-secondary)]">
                      {p.agent_instruction}
                    </p>
                  </div>
                  {p.status !== "ACTIVE" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={saving}
                      onClick={() => handleActivatePrompt(p.id)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Áp dụng phiên bản này
                    </Button>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 4: AI AUDIT & COST */}
      {tab === "audit" && canViewAudit && (
        <Card>
          <CardHeader>
            <CardTitle>
              Nhật ký Hoạt động AI ({dashboard.recentAudits.length})
            </CardTitle>
            <CardDescription>
              Lưu cố định mọi yêu cầu AI, hành động bị chặn bảo vệ và trạng thái
              xử lý. Tuyệt đối không ghi khóa bí mật hay thông tin nhạy cảm.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {dashboard.recentAudits.length === 0 ? (
              <p className="py-8 text-center text-sm text-[var(--color-text-secondary)]">
                Chưa có bản ghi hoạt động AI nào.
              </p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] text-xs uppercase text-[var(--color-text-secondary)]">
                        <th className="py-2.5 pr-4">Thời gian</th>
                        <th className="py-2.5 pr-4">Người dùng</th>
                        <th className="py-2.5 pr-4">Trợ lý AI</th>
                        <th className="py-2.5 pr-4">Tác vụ</th>
                        <th className="py-2.5 pr-4">Trạng thái</th>
                        <th className="py-2.5">Ghi chú</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-border)]/70">
                      {pagedAudits.items.map((log) => {
                        const meta = AI_AUDIT_STATUS_META[log.status];
                        return (
                          <tr key={log.id}>
                            <td className="whitespace-nowrap py-2.5 pr-4 text-xs text-[var(--color-text-secondary)]">
                              {new Date(log.created_at).toLocaleString("vi-VN")}
                            </td>
                            <td className="py-2.5 pr-4 text-xs font-medium text-[var(--color-text-primary)]">
                              {log.user_email}
                            </td>
                            <td className="whitespace-nowrap py-2.5 pr-4 text-xs">
                              {AI_AGENT_LABELS[log.agent_code] ?? log.agent_code}
                            </td>
                            <td className="py-2.5 pr-4 text-xs text-[var(--color-text-primary)]">
                              {AI_ACTION_LABELS[log.action] ?? log.action}
                            </td>
                            <td className="whitespace-nowrap py-2.5 pr-4">
                              <Badge variant={meta.variant}>
                                {log.status === "SUCCESS" ? (
                                  <CheckCircle2 className="mr-1 h-3 w-3" />
                                ) : (
                                  <AlertTriangle className="mr-1 h-3 w-3" />
                                )}
                                {meta.label}
                              </Badge>
                            </td>
                            <td className="max-w-sm py-2.5 text-xs text-[var(--color-text-secondary)]">
                              {log.error_message ||
                                (log.write_action && log.write_action !== "NONE"
                                  ? log.write_action
                                  : "Chỉ đọc / Gợi ý")}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  page={pagedAudits.page}
                  pageSize={DEFAULT_PAGE_SIZE}
                  total={pagedAudits.total}
                  onPageChange={setAuditPage}
                />
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

