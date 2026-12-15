import { getCurrentActor } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/authorization";
import { listClassesForActor } from "@/lib/services/class-service";
import { getCurriculumData } from "@/lib/services/curriculum-service";
import { listSubjectsForActor } from "@/lib/services/subject-service";
import { listQuestionsForActor } from "@/lib/services/question-service";
import { QuestionBankManager } from "@/components/questions/question-bank-manager";

export default async function QuestionsPage() {
  const actor = await getCurrentActor();
  const [result, classes, subjects, curriculum] = await Promise.all([
    listQuestionsForActor(actor, { page: 1, page_size: 10 }),
    listClassesForActor(actor),
    listSubjectsForActor(actor),
    getCurriculumData(actor),
  ]);

  return (
    <QuestionBankManager
      title="Ngân hàng Câu hỏi"
      subtitle="Quản lý tập trung 9 loại câu hỏi theo Ngành/Lớp, Môn học và trạng thái phê duyệt QL-01."
      initialItems={result.items}
      initialTotal={result.total}
      classes={classes}
      subjects={subjects}
      lessons={curriculum.lessons}
      topics={curriculum.topics}
      canCreate={Boolean(actor && hasPermission(actor, "questions", "CREATE"))}
      canEdit={Boolean(actor && hasPermission(actor, "questions", "EDIT"))}
      canSubmit={Boolean(actor && hasPermission(actor, "questions", "SUBMIT"))}
      canArchive={Boolean(actor && hasPermission(actor, "questions", "DELETE"))}
      canRestore={Boolean(actor && hasPermission(actor, "questions", "RESTORE"))}
    />
  );
}

