import { BusinessRuleError } from "@/shared/domain/errors";
import type {
  ExportFileFormat,
  IExamExportStrategy,
} from "../domain/export-strategy";
import { DocxExportStrategy } from "../infrastructure/docx-export-strategy";
import { PdfExportStrategy } from "../infrastructure/pdf-export-strategy";

/**
 * Factory Pattern (OCP): resolves the export strategy by format.
 * Supports registering custom exporters without modifying DocumentExportService.
 */
export class ExamExportFactory {
  private readonly strategies = new Map<ExportFileFormat, IExamExportStrategy>();

  constructor(strategies?: IExamExportStrategy[]) {
    const defaults = strategies ?? [
      new DocxExportStrategy(),
      new PdfExportStrategy(),
    ];
    for (const s of defaults) {
      this.strategies.set(s.format, s);
    }
  }

  getStrategy(format: ExportFileFormat): IExamExportStrategy {
    const strategy = this.strategies.get(format);
    if (!strategy) {
      throw new BusinessRuleError(
        `Định dạng xuất '${format}' chưa được hỗ trợ.`,
        "UNSUPPORTED_EXPORT_FORMAT"
      );
    }
    return strategy;
  }
}

