import { getCurrentActor } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/authorization";
import { getExamDetailForActor } from "@/lib/services/exam-generator-service";
import { ExamEditorSplit } from "@/components/exams/exam-editor-split";

export default async function ExamEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const actor = await getCurrentActor();
  const { id } = await params;
  const exam = await getExamDetailForActor(actor, id);

  return (
    <ExamEditorSplit
      initialExam={exam}
      canExport={Boolean(actor && hasPermission(actor, "exams", "EXPORT"))}
    />
  );
}

