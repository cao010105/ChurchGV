import { logAudit } from "@/lib/audit/logger";
import { examExportsRepo } from "@/lib/db/exam-repositories";
import { assertPermission } from "@/lib/rbac/authorization";
import { BusinessRuleError } from "@/shared/domain/errors";
import { ExamExportFactory } from "@/modules/exports/application/export-factory";
import type {
  ExportDocumentType,
  ExportFileFormat,
} from "@/modules/exports/domain/export-strategy";
import type { ActorContext } from "@/types/domain";
import { getExamDetailForActor } from "./exam-generator-service";

export type { ExportDocumentType, ExportFileFormat };

export class DocumentExportService {
  constructor(private readonly factory = new ExamExportFactory()) {}

  async exportExam(
    actor: ActorContext | null,
    params: {
      examId: string;
      versionId?: string;
      exportType: ExportDocumentType;
      format: ExportFileFormat;
    }
  ): Promise<{ buffer: Buffer; fileName: string; contentType: string }> {
    const active = assertPermission(actor, "exams", "EXPORT");
    const exam = await getExamDetailForActor(active, params.examId);

    const targetVersions =
      params.exportType === "MULTI_CODE_BUNDLE"
        ? exam.versions
        : [
            exam.versions.find((v) => v.id === params.versionId) ??
              exam.versions[0],
          ].filter(Boolean);

    if (targetVersions.length === 0) {
      throw new BusinessRuleError(
        "Đề thi chưa có mã đề nào để xuất.",
        "NO_EXAM_VERSIONS"
      );
    }

    const strategy = this.factory.getStrategy(params.format);
    const rendered = await strategy.generate(
      exam,
      targetVersions,
      params.exportType
    );

    await examExportsRepo.recordExport({
      exam_id: exam.id,
      exam_version_id: targetVersions[0].id,
      export_type: params.exportType,
      file_format: params.format,
      template_id: exam.template_id,
      exported_by: active.user.id,
    });

    await logAudit({
      userId: active.user.id,
      userEmail: active.user.email,
      action: params.format === "DOCX" ? "EXAM_EXPORT_DOCX" : "EXAM_EXPORT_PDF",
      entityType: "Exam",
      entityId: exam.id,
      changes: {
        exportType: params.exportType,
        variantCount: targetVersions.length,
      },
    });

    const safeCode = exam.code.replace(/[^A-Za-z0-9_-]/g, "");
    return {
      buffer: rendered.buffer,
      fileName: `${safeCode}-${params.exportType.toLowerCase()}.${rendered.extension}`,
      contentType: rendered.contentType,
    };
  }
}

const defaultExportService = new DocumentExportService();

export async function exportExamDocument(
  actor: ActorContext | null,
  params: {
    examId: string;
    versionId?: string;
    exportType: ExportDocumentType;
    format: ExportFileFormat;
  }
) {
  return defaultExportService.exportExam(actor, params);
}
