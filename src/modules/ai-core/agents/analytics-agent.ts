import { curriculumRepo } from "@/lib/db/curriculum-repositories";
import { questionsRepo } from "@/lib/db/question-repositories";
import { classesRepo } from "@/lib/db/repositories";
import { AI_DISCLAIMER } from "@/modules/ai/domain/ai-provider";
import type { ActorContext, DifficultyLevel } from "@/types/domain";
import { AiCoreOrchestrator } from "../application/orchestrator";
import type { ILlmProvider } from "../domain/types";
import { aiFeedbackRepo } from "../infrastructure/ai-repositories";

export interface ExamScoreSample {
  scores: number[];
  maxScore?: number;
  examTitle?: string;
}

export interface AiAnalyticsReport {
  jobId: string;
  overview: string;
  bankMetrics: {
    totalQuestions: number;
    approved: number;
    pending: number;
    draft: number;
    rejected: number;
    revisionRequired: number;
    byDifficulty: Record<DifficultyLevel, number>;
    weakTopics: Array<{ topicName: string; approvedCount: number }>;
    byClass: Array<{ className: string; approvedCount: number; totalCount: number }>;
  };
  scoreMetrics?: {
    examTitle: string;
    sampleSize: number;
    average: number;
    highest: number;
    lowest: number;
    passRatePercent: number;
  };
  findings: string[];
  possibleCauses: string[];
  recommendations: string[];
  confidenceLevel: "HIGH" | "MEDIUM" | "LOW";
  feedbackTotal: number;
  disclaimer: string;
}

export class AiAnalyticsAgent {
  static async analyze(
    actor: ActorContext | null,
    input?: {
      scoreSample?: ExamScoreSample;
      providerOverride?: ILlmProvider;
    }
  ): Promise<AiAnalyticsReport> {
    const [bank, classes, topics, feedback] = await Promise.all([
      questionsRepo.loadBankSnapshot(),
      classesRepo.list(),
      curriculumRepo.listTopics(),
      aiFeedbackRepo.listRecent(200),
    ]);

    const classMap = new Map(classes.map((c) => [c.id, c.name]));

    let approved = 0;
    let pending = 0;
    let draft = 0;
    let rejected = 0;
    let revisionRequired = 0;

    const byDifficulty: Record<DifficultyLevel, number> = {
      REMEMBER: 0,
      UNDERSTAND: 0,
      APPLY: 0,
      ANALYZE: 0,
    };

    const classStats = new Map<string, { approvedCount: number; totalCount: number }>();

    for (const q of bank.questions) {
      if (q.status === "APPROVED") approved += 1;
      else if (q.status === "PENDING") pending += 1;
      else if (q.status === "DRAFT") draft += 1;
      else if (q.status === "REJECTED") rejected += 1;
      else if (q.status === "REVISION_REQUIRED") revisionRequired += 1;

      if (q.status !== "ARCHIVED") {
        byDifficulty[q.difficulty_level] =
          (byDifficulty[q.difficulty_level] ?? 0) + 1;
      }

      const agg = classStats.get(q.class_id) ?? { approvedCount: 0, totalCount: 0 };
      agg.totalCount += 1;
      if (q.status === "APPROVED") agg.approvedCount += 1;
      classStats.set(q.class_id, agg);
    }

    const byClass = Array.from(classStats.entries()).map(([cid, st]) => ({
      className: classMap.get(cid) ?? "Lớp khác",
      approvedCount: st.approvedCount,
      totalCount: st.totalCount,
    }));

    const weakTopics = topics
      .filter((t) => t.status === "ACTIVE")
      .map((t) => ({
        topicName: t.name,
        approvedCount: bank.questions.filter(
          (q) => q.topic_id === t.id && q.status === "APPROVED"
        ).length,
      }))
      .filter((x) => x.approvedCount < 5)
      .sort((a, b) => a.approvedCount - b.approvedCount)
      .slice(0, 10);

    // Optional exam score analytics (strictly aggregate statistics — NO student PII)
    let scoreMetrics: AiAnalyticsReport["scoreMetrics"];
    const validScores = (input?.scoreSample?.scores ?? []).filter(
      (n) => typeof n === "number" && Number.isFinite(n) && n >= 0
    );
    if (validScores.length > 0) {
      const maxScore = input?.scoreSample?.maxScore || 10;
      const avg =
        validScores.reduce((s, n) => s + n, 0) / validScores.length;
      const passed = validScores.filter((n) => n >= maxScore * 0.5).length;
      scoreMetrics = {
        examTitle: input?.scoreSample?.examTitle?.trim() || "Bài kiểm tra",
        sampleSize: validScores.length,
        average: Number(avg.toFixed(2)),
        highest: Math.max(...validScores),
        lowest: Math.min(...validScores),
        passRatePercent: Math.round((passed / validScores.length) * 100),
      };
    }

    const findings: string[] = [];
    const possibleCauses: string[] = [];
    const recommendations: string[] = [];

    if (bank.questions.length === 0) {
      findings.push("Ngân hàng câu hỏi hiện chưa có dữ liệu.");
      recommendations.push(
        "Bắt đầu soạn hoặc nhập Excel câu hỏi đề xuất và gửi phê duyệt QL-01."
      );
    } else {
      const approvalRate = Math.round((approved / bank.questions.length) * 100);
      findings.push(
        `Tỷ lệ câu hỏi đã phê duyệt đạt ${approvalRate}% (${approved}/${bank.questions.length} câu).`
      );
      if (pending > 0) {
        findings.push(`Hiện còn ${pending} câu hỏi đang chờ phê duyệt QL-01.`);
        recommendations.push(
          "Nhắc Huynh trưởng cấp cao và Cha rà soát hàng chờ phê duyệt để bổ sung kho câu chính thức."
        );
      }
      if (weakTopics.length > 0) {
        findings.push(
          `Có ${weakTopics.length} chủ đề hiện dưới 5 câu hỏi đã duyệt (thiếu dữ liệu cho ma trận).`
        );
        possibleCauses.push(
          "Một số câu hỏi có thể chưa được gắn Chủ đề hoặc vẫn đang ở trạng thái Bản nháp / Chờ duyệt."
        );
        recommendations.push(
          `Ưu tiên bổ sung câu hỏi cho các chủ đề: ${weakTopics
            .slice(0, 3)
            .map((w) => w.topicName)
            .join(", ")}.`
        );
      }
      if (byDifficulty.APPLY + byDifficulty.ANALYZE === 0 && approved > 0) {
        findings.push("Ngân hàng hiện chưa có câu hỏi mức Vận dụng và Vận dụng cao.");
        recommendations.push(
          "Bổ sung câu hỏi tình huống ứng dụng đời sống đức tin cho các lớp lớn."
        );
      }
    }

    if (scoreMetrics) {
      findings.push(
        `Kết quả "${scoreMetrics.examTitle}" (${scoreMetrics.sampleSize} bài): điểm trung bình ${scoreMetrics.average}, tỷ lệ đạt ${scoreMetrics.passRatePercent}%.`
      );
      if (scoreMetrics.passRatePercent < 70) {
        possibleCauses.push(
          "Đề thi có thể hơi khó so với mức độ ôn tập hoặc một số chủ đề cần giảng kỹ hơn."
        );
        recommendations.push(
          "Tổ chức buổi ôn tập ngắn cho các chủ đề trọng tâm trước kỳ thi tiếp theo (lưu ý: số liệu chỉ dùng hỗ trợ giảng dạy, không đánh giá phẩm chất cá nhân)."
        );
      }
    }

    const execution = await AiCoreOrchestrator.execute<string>({
      actor,
      agentCode: "ANALYTICS",
      taskType: "ANALYZE_RESULTS",
      requiredPermission: "VIEW",
      taskInstruction:
        "Tóm tắt ngắn gọn tình hình ngân hàng câu hỏi và đề xuất cải thiện dựa trên số liệu tổng hợp (không đưa ra kết luận về phẩm chất cá nhân).",
      userInput: JSON.stringify({
        totalQuestions: bank.questions.length,
        approved,
        pending,
        weakTopicCount: weakTopics.length,
        scoreMetrics,
      }),
      providerOverride:
        input?.providerOverride ?? {
          name: "ANALYTICS_ENGINE",
          async generate() {
            return {
              provider: "ANALYTICS_ENGINE",
              model: "statistical-summary-v1",
              text: `Hệ thống hiện có ${bank.questions.length} câu hỏi (${approved} đã duyệt, ${pending} chờ duyệt) và ${weakTopics.length} chủ đề cần bổ sung thêm câu hỏi.`,
              inputTokens: 60,
              outputTokens: 35,
              latencyMs: 3,
            };
          },
        },
    });

    const confidenceLevel: AiAnalyticsReport["confidenceLevel"] =
      bank.questions.length >= 20
        ? "HIGH"
        : bank.questions.length >= 5
          ? "MEDIUM"
          : "LOW";

    return {
      jobId: execution.job.id,
      overview: execution.output,
      bankMetrics: {
        totalQuestions: bank.questions.length,
        approved,
        pending,
        draft,
        rejected,
        revisionRequired,
        byDifficulty,
        weakTopics,
        byClass,
      },
      scoreMetrics,
      findings,
      possibleCauses,
      recommendations,
      confidenceLevel,
      feedbackTotal: feedback.length,
      disclaimer: AI_DISCLAIMER,
    };
  }
}

