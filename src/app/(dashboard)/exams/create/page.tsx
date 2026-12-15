import { getCurrentActor } from "@/lib/auth/session";
import { listBlueprintsWithDetails } from "@/lib/services/blueprint-service";
import { listClassesForActor } from "@/lib/services/class-service";
import { listQuestionsForActor } from "@/lib/services/question-service";
import { listSubjectsForActor } from "@/lib/services/subject-service";
import { ExamCreatorWizard } from "@/components/exams/exam-creator-wizard";

export default async function CreateExamPage() {
  const actor = await getCurrentActor();
  const [classes, subjects, blueprints, approvedResult] = await Promise.all([
    listClassesForActor(actor),
    listSubjectsForActor(actor),
    listBlueprintsWithDetails(actor),
    listQuestionsForActor(actor, { status: "APPROVED", page: 1, page_size: 100 }),
  ]);

  return (
    <ExamCreatorWizard
      classes={classes}
      subjects={subjects}
      blueprints={blueprints}
      approvedQuestions={approvedResult.items}
    />
  );
}

