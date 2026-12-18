import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { assertPermission } from "@/lib/rbac/authorization";
import { getExamDetailForActor } from "@/lib/services/exam-generator-service";
import { resolveExamHeaderConfig } from "@/modules/exams/domain/exam-header";
import { PrintTriggerBar } from "@/components/exams/print-trigger-bar";
import { ExamA4Document } from "@/components/exams/exam-a4-sheet";

/**
 * Dedicated A4 Print Layout (outside DashboardLayout -> ZERO sidebar/topbar chrome).
 * Times New Roman: 13pt question stem, 12pt A/B/C/D options, 2-sided A4 fit, never splits a question.
 */
export default async function ExamPrintPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ versionId?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  assertPermission(actor, "exams", "EXPORT");

  const { id } = await params;
  const query = await searchParams;
  const exam = await getExamDetailForActor(actor, id);
  const version =
    exam.versions.find((v) => v.id === query.versionId) ?? exam.versions[0];

  const header = resolveExamHeaderConfig(exam, version);

  return (
    <div className="min-h-screen bg-slate-100 py-6 print:bg-white print:p-0">
      <style>{`
        @page {
          size: A4 portrait;
          margin: 11mm 14mm 11mm 14mm;
        }
        @media print {
          html, body {
            width: 210mm;
            background: white !important;
            margin: 0 !important;
            padding: 0 !important;
            font-family: "Times New Roman", Times, serif !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .a4-print-sheet {
            width: 100% !important;
            max-width: none !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            box-shadow: none !important;
            border: none !important;
          }
          .exam-question-block {
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
          .exam-section-header {
            break-after: avoid !important;
            page-break-after: avoid !important;
          }
        }
      `}</style>

      <div className="mx-auto max-w-[210mm] px-4 print:max-w-none print:px-0">
        <PrintTriggerBar examTitle={exam.title} />

        <ExamA4Document
          header={header}
          questions={version.questions}
          totalPoints={exam.total_points}
          variantCount={exam.versions.length}
          mode="print"
        />
      </div>
    </div>
  );
}
