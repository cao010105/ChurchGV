import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { curriculumRepo } from "@/lib/db/curriculum-repositories";
import { questionsRepo } from "@/lib/db/question-repositories";
import { handleApiError } from "@/lib/http";
import { assertPermission } from "@/lib/rbac/authorization";
import { questionSelectionService } from "@/modules/exams/application/question-selection-service";
import {
  buildQuestionLessonMap,
  listAllQuestionLessonLinks,
} from "@/modules/questions/application/question-lesson-service";

export async function GET(req: Request) {
  try {
    const actor = await getCurrentActor();
    assertPermission(actor, "exams", "VIEW");

    const { searchParams } = new URL(req.url);
    const classId = (searchParams.get("class_id") ?? "").trim();
    const subjectId = (searchParams.get("subject_id") ?? "").trim();
    const lessonIdsParam = (searchParams.get("lesson_ids") ?? "").trim();
    const selectedLessonIds = lessonIdsParam
      ? lessonIdsParam.split(",").map((x) => x.trim()).filter(Boolean)
      : [];

    if (!classId) {
      return NextResponse.json({
        lessonStats: [],
        eligibleCount: 0,
        eligibleQuestionIds: [],
      });
    }

    const [bank, lessons, links] = await Promise.all([
      questionsRepo.loadBankSnapshot(),
      curriculumRepo.listLessons(),
      listAllQuestionLessonLinks(),
    ]);

    const questionLessonMap = buildQuestionLessonMap(bank.questions, links);
    const lessonStats = questionSelectionService.computeLessonStats({
      classId,
      subjectId: subjectId || undefined,
      lessons,
      questions: bank.questions,
      questionLessonMap,
    });

    const officialPool = bank.questions.filter(
      (q) =>
        q.status === "APPROVED" &&
        Boolean(q.approved_version_id) &&
        q.class_id === classId &&
        (!subjectId || q.subject_id === subjectId)
    );

    const eligible =
      selectedLessonIds.length > 0
        ? questionSelectionService.filterOfficialPoolByLessons({
            officialPool,
            questionLessonMap,
            selectedLessonIds,
          })
        : [];

    return NextResponse.json({
      lessonStats,
      eligibleCount: eligible.length,
      eligibleQuestionIds: eligible.map((q) => q.id),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

