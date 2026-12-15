import type {
  ExamDetail,
  ExamVersionDetail,
} from "@/lib/services/exam-generator-service";

export type ExportDocumentType =
  | "EXAM_ONLY"
  | "ANSWER_KEY"
  | "EXAM_WITH_ANSWERS"
  | "GRADING_RUBRIC"
  | "MATRIX"
  | "OUTLINE"
  | "MULTI_CODE_BUNDLE";

export type ExportFileFormat = "DOCX" | "PDF";

export interface ExportStrategyResult {
  buffer: Buffer;
  extension: string;
  contentType: string;
}

/**
 * Strategy Pattern (OCP + DIP) for document exporters.
 * New formats (HTML, Markdown, ZIP) implement this interface without modifying callers.
 */
export interface IExamExportStrategy {
  readonly format: ExportFileFormat;
  generate(
    exam: ExamDetail,
    versions: readonly ExamVersionDetail[],
    exportType: ExportDocumentType
  ): Promise<ExportStrategyResult>;
}

