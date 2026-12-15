import { getCurrentActor } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/authorization";
import { listClassesForActor } from "@/lib/services/class-service";
import { getCurriculumData } from "@/lib/services/curriculum-service";
import { listSubjectsForActor } from "@/lib/services/subject-service";
import { listQuestionsForActor } from "@/lib/services/question-service";
import { QuestionBankManager } from "@/components/questions/question-bank-manager";

export default async function MyQuestionsPage() {
  const actor = await getCurrentActor();
  const [result, classes, subjects, curriculum] = await Promise.all([
    listQuestionsForActor(actor, { created_by_me: true, page: 1, page_size: 10 }),
    listClassesForActor(actor),
    listSubjectsForActor(actor),
    getCurriculumData(actor),
  ]);

  return (
    <QuestionBankManager
      title="Câu hỏi của tôi"
      subtitle="Theo dõi trạng thái phê duyệt, chỉnh sửa các câu bị yêu cầu sửa và gửi xét duyệt QL-01."
      onlyMine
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

