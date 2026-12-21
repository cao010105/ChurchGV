import { BusinessRuleError } from "@/shared/domain/errors";
import {
  getQuestionCategoryGroup,
  getQuestionGroupLabelFromType,
  matchesBlueprintItemType,
} from "@/lib/question-groups";
import type {
  ExamBlueprintItemRecord,
  ExamSelectionMode,
  QuestionRecord,
} from "@/types/domain";
import { ExamSnapshotFactory } from "./snapshot-factory";

export interface SelectedExamSlot {
  question: QuestionRecord;
  points: number;
  sectionTitle: string;
}

export interface QuestionSelectionContext {
  officialPool: readonly QuestionRecord[];
  blueprintItems: readonly ExamBlueprintItemRecord[];
  selectedQuestionIds: readonly string[];
  totalPoints: number;
  avoidRecentReuse: boolean;
  topicNames: ReadonlyMap<string, string>;
}

/**
 * Strategy Pattern (OCP + SRP): encapsulates AUTO, MANUAL, and HYBRID
 * question selection algorithms without bloating ExamGeneratorService.
 */
export interface IQuestionSelectionStrategy {
  readonly mode: ExamSelectionMode;
  select(ctx: QuestionSelectionContext): SelectedExamSlot[];
}

function sectionForQuestion(q: QuestionRecord): string {
  const group = getQuestionCategoryGroup(q.question_type);
  if (group === "PRAYER") return "PHẦN CÂU KINH";
  if (group === "ESSAY") return "PHẦN TỰ LUẬN";
  return "PHẦN TRẮC NGHIỆM";
}

function matchesCell(q: QuestionRecord, item: ExamBlueprintItemRecord): boolean {
  const isGroupMatrix = !item.topic_id;
  if (!isGroupMatrix) {
    if (q.topic_id !== item.topic_id) return false;
    if (q.difficulty_level !== item.difficulty_level) return false;
  }
  return matchesBlueprintItemType(q.question_type, item.question_type, isGroupMatrix);
}

export class ManualQuestionSelectionStrategy
  implements IQuestionSelectionStrategy
{
  readonly mode = "MANUAL" as const;

  select(ctx: QuestionSelectionContext): SelectedExamSlot[] {
    if (ctx.selectedQuestionIds.length === 0) {
      throw new BusinessRuleError(
        "Chế độ Thủ công yêu cầu chọn ít nhất 1 câu hỏi đã phê duyệt.",
        "EMPTY_MANUAL_SELECTION"
      );
    }

    const officialById = new Map(ctx.officialPool.map((q) => [q.id, q]));
    const perQuestionPoints = Number(
      (ctx.totalPoints / ctx.selectedQuestionIds.length).toFixed(2)
    );
    const seen = new Set<string>();
    const slots: SelectedExamSlot[] = [];

    for (const qId of ctx.selectedQuestionIds) {
      const q = officialById.get(qId);
      if (!q) {
        throw new BusinessRuleError(
          `Câu hỏi '${qId}' chưa được phê duyệt (APPROVED) hoặc không thuộc Lớp/Môn đã chọn. Tuyệt đối không thể đưa vào đề thi chính thức.`,
          "UNAPPROVED_QUESTION_FORBIDDEN"
        );
      }
      if (seen.has(q.id)) continue;
      seen.add(q.id);
      slots.push({
        question: q,
        points: perQuestionPoints,
        sectionTitle: "PHẦN BÀI LÀM",
      });
    }
    return slots;
  }
}

export class MatrixBasedSelectionStrategy implements IQuestionSelectionStrategy {
  constructor(readonly mode: "AUTO" | "HYBRID") {}

  select(ctx: QuestionSelectionContext): SelectedExamSlot[] {
    if (ctx.blueprintItems.length === 0) {
      throw new BusinessRuleError(
        "Ma trận đề thi chưa có dòng cấu hình nào.",
        "EMPTY_BLUEPRINT"
      );
    }

    const officialById = new Map(ctx.officialPool.map((q) => [q.id, q]));
    const manualQueue: QuestionRecord[] = [];

    if (this.mode === "HYBRID") {
      for (const qId of ctx.selectedQuestionIds) {
        const q = officialById.get(qId);
        if (!q) {
          throw new BusinessRuleError(
            `Câu hỏi chọn sẵn '${qId}' chưa được phê duyệt (APPROVED) hoặc ngoài phạm vi Lớp/Môn.`,
            "UNAPPROVED_QUESTION_FORBIDDEN"
          );
        }
        manualQueue.push(q);
      }
    }

    const usedIds = new Set<string>();
    const slots: SelectedExamSlot[] = [];
    const shortfalls: string[] = [];

    for (const item of ctx.blueprintItems) {
      const picked: QuestionRecord[] = [];

      // 1. Prioritize manual picks in HYBRID mode
      for (const mq of manualQueue) {
        if (picked.length >= item.question_count) break;
        if (!usedIds.has(mq.id) && matchesCell(mq, item)) {
          picked.push(mq);
          usedIds.add(mq.id);
        }
      }

      // 2. Fill remaining from official APPROVED pool
      const remainingNeeded = item.question_count - picked.length;
      if (remainingNeeded > 0) {
        let candidates = ctx.officialPool.filter(
          (q) => !usedIds.has(q.id) && matchesCell(q, item)
        );
        candidates = ExamSnapshotFactory.shuffle(candidates);
        if (ctx.avoidRecentReuse) {
          candidates = [...candidates].sort((a, b) => a.usage_count - b.usage_count);
        }

        if (candidates.length < remainingNeeded) {
          const label = !item.topic_id
            ? `Loại "${getQuestionGroupLabelFromType(item.question_type)}"`
            : `Chủ đề "${ctx.topicNames.get(item.topic_id) ?? item.topic_id}" – Mức độ ${item.difficulty_level}`;
          shortfalls.push(
            `${label}: thiếu ${
              remainingNeeded - candidates.length
            } câu (cần ${item.question_count}, có ${
              picked.length + candidates.length
            } câu APPROVED).`
          );
          continue;
        }

        for (const chosen of candidates.slice(0, remainingNeeded)) {
          picked.push(chosen);
          usedIds.add(chosen.id);
        }
      }

      for (const q of picked) {
        slots.push({
          question: q,
          points: item.points_per_question,
          sectionTitle: sectionForQuestion(q),
        });
      }
    }

    if (shortfalls.length > 0) {
      throw new BusinessRuleError(
        `Ngân hàng câu hỏi APPROVED không đủ theo Ma trận:\n${shortfalls.join("\n")}`,
        "INSUFFICIENT_APPROVED_QUESTIONS"
      );
    }

    return slots;
  }
}

export class QuestionSelectionStrategyFactory {
  static create(mode: ExamSelectionMode): IQuestionSelectionStrategy {
    switch (mode) {
      case "MANUAL":
        return new ManualQuestionSelectionStrategy();
      case "AUTO":
        return new MatrixBasedSelectionStrategy("AUTO");
      case "HYBRID":
        return new MatrixBasedSelectionStrategy("HYBRID");
    }
  }
}

