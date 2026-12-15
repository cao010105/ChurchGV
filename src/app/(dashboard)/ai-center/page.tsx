import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { assertPermission, hasPermission } from "@/lib/rbac/authorization";
import { listClassesForActor } from "@/lib/services/class-service";
import { getCurriculumData } from "@/lib/services/curriculum-service";
import { listSubjectsForActor } from "@/lib/services/subject-service";
import { AiDocumentReaderAgent } from "@/modules/ai-core/agents/document-reader-agent";
import { AiCoreOrchestrator } from "@/modules/ai-core/application/orchestrator";
import { AiPromptManager } from "@/modules/ai-core/application/prompt-manager";
import { AiCenterShell } from "@/components/ai-center/ai-center-shell";

export default async function AiCenterPage() {
  const rawActor = await getCurrentActor();
  if (!rawActor) redirect("/login");
  const actor = assertPermission(rawActor, "ai", "VIEW");

  const canManage = hasPermission(actor, "ai", "MANAGE");
  const canViewAudit = hasPermission(actor, "ai", "VIEW_AUDIT");
  const canCreateAi = hasPermission(actor, "ai", "CREATE");
  const canCreateKnowledge = hasPermission(actor, "knowledge", "CREATE");
  const canApproveKnowledge = hasPermission(actor, "knowledge", "APPROVE");

  const [dashboard, prompts, classes, subjects, curriculum, documents] =
    await Promise.all([
      AiCoreOrchestrator.getDashboardData(actor),
      canManage ? AiPromptManager.listPrompts(actor) : Promise.resolve([]),
      listClassesForActor(actor),
      listSubjectsForActor(actor),
      getCurriculumData(actor),
      hasPermission(actor, "knowledge", "VIEW")
        ? AiDocumentReaderAgent.listDocuments(actor)
        : Promise.resolve([]),
    ]);

  return (
    <AiCenterShell
      initialDashboard={dashboard}
      initialPrompts={prompts}
      initialDocuments={documents}
      classes={classes}
      subjects={subjects}
      lessons={curriculum.lessons}
      topics={curriculum.topics}
      canManage={canManage}
      canViewAudit={canViewAudit}
      canCreateAi={canCreateAi}
      canCreateKnowledge={canCreateKnowledge}
      canApproveKnowledge={canApproveKnowledge}
    />
  );
}
