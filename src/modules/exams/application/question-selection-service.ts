import { BusinessRuleError } from "@/shared/domain/errors";
import { ExamSnapshotFactory } from "@/modules/exams/domain/snapshot-factory";
import type { SelectedExamSlot } from "@/modules/exams/domain/selection-strategy";
import { formatLessonLabel } from "@/modules/questions/application/question-lesson-service";
import type { LessonRecord, QuestionRecord } from "@/types/domain";

export interface LessonAvailabilityStat {
  lesson_id: string;
  lesson_number: number;
  title: string;
  label: string;
  total: number;
  approved: number;
  mcq: number;
  essay: number;
}

const MCQ_TYPES = new Set([
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "TRUE_FALSE",
  "MATCHING",
  "FILL_IN_BLANK",
]);

export class QuestionSelectionService {
  /**
   * Computes per-lesson question availability stats for a given class (and optional subject).
   */
  computeLessonStats(params: {
    classId: string;
    subjectId?: string;
    lessons: readonly LessonRecord[];
    questions: readonly QuestionRecord[];
    questionLessonMap: Map<string, string[]>;
  }): LessonAvailabilityStat[] {
    const classLessons = params.lessons
      .filter(
        (l) =>
          l.class_id === params.classId &&
          l.status === "ACTIVE" &&
          (!params.subjectId || l.subject_id === params.subjectId)
      )
      .sort((a, b) => a.lesson_number - b.lesson_number);

    return classLessons.map((lesson) => {
      let total = 0;
      let approved = 0;
      let mcq = 0;
      let essay = 0;

      for (const q of params.questions) {
        if (q.status === "ARCHIVED") continue;
        if (q.class_id !== params.classId) continue;
        if (params.subjectId && q.subject_id !== params.subjectId) continue;
        const qLessons = params.questionLessonMap.get(q.id) ?? [];
        if (!qLessons.includes(lesson.id)) continue;

        total++;
        if (q.status === "APPROVED" && Boolean(q.approved_version_id)) {
          approved++;
          if (MCQ_TYPES.has(q.question_type)) {
            mcq++;
          } else {
            essay++;
          }
        }
      }

      return {
        lesson_id: lesson.id,
        lesson_number: lesson.lesson_number,
        title: lesson.title,
        label: formatLessonLabel(lesson),
        total,
        approved,
        mcq,
        essay,
      };
    });
  }

  /**
   * STRICT lesson-scoped filter.
   * ONLY returns APPROVED, non-archived questions belonging to classId (+ subjectId)
   * whose linked lessons intersect selectedLessonIds.
   * ZERO fallback to unselected lessons or questions without lessons.
   */
  filterOfficialPoolByLessons(params: {
    officialPool: readonly QuestionRecord[];
    questionLessonMap: Map<string, string[]>;
    selectedLessonIds: readonly string[];
  }): QuestionRecord[] {
    const selectedSet = new Set(
      params.selectedLessonIds.map((x) => x.trim()).filter(Boolean)
    );
    if (selectedSet.size === 0) {
      return [];
    }

    return params.officialPool.filter((q) => {
      if (q.status !== "APPROVED" || !q.approved_version_id) return false;
      const qLessons = params.questionLessonMap.get(q.id) ?? [];
      if (qLessons.length === 0) return false;
      return qLessons.some((lid) => selectedSet.has(lid));
    });
  }

  /**
   * Controlled Random selection strictly within the already lesson-filtered pool.
   * NEVER falls back to unselected lessons. Throws detailed per-lesson shortfall report.
   */
  selectRandomFromSelectedLessons(params: {
    lessonScopedPool: readonly QuestionRecord[];
    selectedLessons: readonly LessonRecord[];
    questionLessonMap: Map<string, string[]>;
    questionCount: number;
    totalPoints: number;
    avoidRecentReuse: boolean;
  }): SelectedExamSlot[] {
    if (params.selectedLessons.length === 0) {
      throw new BusinessRuleError(
        "Vui lòng chọn ít nhất một Bài học để tạo đề thi.",
        "LESSON_REQUIRED"
      );
    }

    const pool = [...params.lessonScopedPool];
    if (pool.length < params.questionCount) {
      const shortage = params.questionCount - pool.length;
      const breakdown = params.selectedLessons
        .map((lesson) => {
          const countInLesson = pool.filter((q) =>
            (params.questionLessonMap.get(q.id) ?? []).includes(lesson.id)
          ).length;
          return `- ${formatLessonLabel(lesson)}: ${countInLesson} câu đã duyệt`;
        })
        .join("\n");

      throw new BusinessRuleError(
        `Không đủ câu hỏi đã phê duyệt trong các bài học đã chọn (cần ${params.questionCount} câu, hiện có ${pool.length} câu, thiếu ${shortage} câu).\n${breakdown}\nHệ thống tuyệt đối không tự động lấy câu hỏi từ các bài học khác.`,
        "INSUFFICIENT_LESSON_QUESTIONS"
      );
    }

    // Group by usage_count when avoidRecentReuse is true, shuffle inside each tier
    let ordered: QuestionRecord[];
    if (params.avoidRecentReuse) {
      const tiers = new Map<number, QuestionRecord[]>();
      for (const q of pool) {
        const arr = tiers.get(q.usage_count) ?? [];
        arr.push(q);
        tiers.set(q.usage_count, arr);
      }
      ordered = [];
      for (const usage of Array.from(tiers.keys()).sort((a, b) => a - b)) {
        ordered.push(...ExamSnapshotFactory.shuffle(tiers.get(usage)!));
      }
    } else {
      ordered = ExamSnapshotFactory.shuffle(pool);
    }

    const picked = ordered.slice(0, params.questionCount);
    const basePoints = Number((params.totalPoints / picked.length).toFixed(2));
    let remaining = Number(params.totalPoints.toFixed(2));

    return picked.map((q, idx) => {
      const pts =
        idx === picked.length - 1
          ? Number(Math.max(0.25, remaining).toFixed(2))
          : basePoints;
      remaining = Number((remaining - pts).toFixed(2));
      return {
        question: q,
        points: pts,
        sectionTitle: MCQ_TYPES.has(q.question_type)
          ? "Phần Trắc nghiệm"
          : "Phần Tự luận",
      };
    });
  }
}

export const questionSelectionService = new QuestionSelectionService();

