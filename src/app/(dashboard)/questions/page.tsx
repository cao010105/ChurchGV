import { getCurrentActor } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/authorization";
import { listClassesForActor } from "@/lib/services/class-service";
import { getCurriculumData } from "@/lib/services/curriculum-service";
import { listSubjectsForActor } from "@/lib/services/subject-service";
import { QuestionBankManager } from "@/components/questions/question-bank-manager";

export default async function QuestionsPage() {
  const actor = await getCurrentActor();
  // Defer loading Questions until user selects filters & clicks "Lọc câu hỏi"
  // to avoid unnecessary Google Sheets API requests on initial page open.
  const [classes, subjects, curriculum] = await Promise.all([
    listClassesForActor(actor),
    listSubjectsForActor(actor),
    getCurriculumData(actor),
  ]);

  return (
    <QuestionBankManager
      title="Ngân hàng Câu hỏi"
      subtitle="Chọn Ngành → Lớp → Bài học → Chủ đề rồi nhấn Lọc để xem danh sách câu hỏi."
      initialItems={[]}
      initialTotal={0}
      requireFilterSubmit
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
