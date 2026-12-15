import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  Packer,
  PageBreak,
  PageNumber,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import { safeJsonParse } from "@/lib/utils";
import { resolveExamHeaderConfig } from "@/modules/exams/domain/exam-header";
import type {
  ExamDetail,
  ExamVersionDetail,
} from "@/lib/services/exam-generator-service";
import type { ExamBlueprintItemRecord } from "@/types/domain";
import type {
  ExportDocumentType,
  ExportStrategyResult,
  IExamExportStrategy,
} from "../domain/export-strategy";

const FONT = "Times New Roman";

function buildChurchHeaderTable(hdr: {
  diocese_name: string;
  church_name: string;
  exam_date_label: string;
  class_name: string;
  show_student_box: boolean;
}): Table {
  const noBorder = { style: BorderStyle.NONE, size: 0, color: "FFFFFF" };
  const noBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };
  const classLabel = hdr.class_name.toLowerCase().startsWith("lớp")
    ? hdr.class_name
    : `Lớp ${hdr.class_name}`;

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: noBorders,
            children: [
              new Paragraph({
                spacing: { after: 80 },
                children: [new TextRun({ text: hdr.diocese_name, bold: true, size: 26, font: FONT })],
              }),
              new Paragraph({
                spacing: { after: 80 },
                children: [new TextRun({ text: hdr.church_name, bold: true, size: 26, font: FONT })],
              }),
              new Paragraph({
                spacing: { after: 80 },
                children: [new TextRun({ text: hdr.exam_date_label, bold: true, size: 26, font: FONT })],
              }),
            ],
          }),
          new TableCell({
            width: { size: 50, type: WidthType.PERCENTAGE },
            borders: noBorders,
            children: hdr.show_student_box
              ? [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 80 },
                    children: [new TextRun({ text: "Tên Thánh, Họ và Tên", bold: true, size: 26, font: FONT })],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 80 },
                    children: [new TextRun({ text: ".........................................................", bold: true, size: 24, font: FONT })],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    spacing: { after: 100 },
                    children: [new TextRun({ text: classLabel, bold: true, size: 26, font: FONT })],
                  }),
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    border: {
                      top: { style: BorderStyle.SINGLE, size: 6, color: "4A749F" },
                      bottom: { style: BorderStyle.SINGLE, size: 6, color: "4A749F" },
                      left: { style: BorderStyle.SINGLE, size: 6, color: "4A749F" },
                      right: { style: BorderStyle.SINGLE, size: 6, color: "4A749F" },
                    },
                    spacing: { before: 80, after: 280 },
                    children: [new TextRun({ text: "ĐIỂM", bold: true, size: 26, font: FONT })],
                  }),
                ]
              : [new Paragraph({})],
          }),
        ],
      }),
    ],
  });
}

export class DocxExportStrategy implements IExamExportStrategy {
  readonly format = "DOCX" as const;

  async generate(
    exam: ExamDetail,
    versions: readonly ExamVersionDetail[],
    exportType: ExportDocumentType
  ): Promise<ExportStrategyResult> {
    const allChildren: Array<Paragraph | Table> = [];
    versions.forEach((ver, idx) => {
      if (idx > 0) {
        allChildren.push(new Paragraph({ children: [new PageBreak()] }));
      }
      allChildren.push(...this.buildVersionBlocks(exam, ver, exportType));
    });

    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              size: { width: 11906, height: 16838 }, // A4 twips
              margin: { top: 1020, bottom: 1020, left: 1134, right: 1020 },
            },
          },
          footers: {
            default: new Footer({
              children: [
                new Paragraph({
                  alignment: AlignmentType.CENTER,
                  children: [
                    new TextRun({ text: "Trang ", size: 18, font: FONT }),
                    new TextRun({ children: [PageNumber.CURRENT], size: 18, font: FONT }),
                    new TextRun({ text: " / ", size: 18, font: FONT }),
                    new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 18, font: FONT }),
                  ],
                }),
              ],
            }),
          },
          children: allChildren,
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);
    return {
      buffer,
      extension: "docx",
      contentType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    };
  }

  private buildVersionBlocks(
    exam: ExamDetail,
    version: ExamVersionDetail,
    exportType: ExportDocumentType
  ): Array<Paragraph | Table> {
    const hdr = resolveExamHeaderConfig(exam, version);
    const children: Array<Paragraph | Table> = [
      buildChurchHeaderTable(hdr),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 160, after: 120 },
        children: [
          new TextRun({ text: hdr.exam_title.toUpperCase(), bold: true, size: 28, font: FONT }),
        ],
      }),
    ];

    if (exportType === "MATRIX") {
      const bpSnap = safeJsonParse<{ items?: ExamBlueprintItemRecord[] }>(
        version.blueprint_snapshot_json,
        {}
      );
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          children: [new TextRun({ text: "MA TRẬN ĐỀ THI", bold: true, font: FONT })],
        })
      );
      for (const item of bpSnap.items ?? []) {
        children.push(
          new Paragraph({
            spacing: { after: 80 },
            children: [
              new TextRun({
                text: `• Chủ đề ${item.topic_id} | Mức độ: ${item.difficulty_level} | Loại: ${item.question_type} | Số câu: ${item.question_count} | Điểm: ${item.total_points}đ`,
                size: 22,
                font: FONT,
              }),
            ],
          })
        );
      }
      return children;
    }

    if (exportType === "OUTLINE") {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          children: [new TextRun({ text: "ĐỀ CƯƠNG ÔN TẬP", bold: true, font: FONT })],
        })
      );
      for (const eq of version.questions) {
        children.push(
          new Paragraph({
            spacing: { after: 100 },
            children: [
              new TextRun({ text: `${eq.order_index}. ${eq.snapshot.stem_html}`, bold: true, size: 22, font: FONT }),
            ],
          })
        );
        if (eq.snapshot.explanation_html) {
          children.push(
            new Paragraph({
              spacing: { after: 120 },
              children: [
                new TextRun({ text: `   Gợi ý ôn tập: ${eq.snapshot.explanation_html}`, italics: true, size: 22, font: FONT }),
              ],
            })
          );
        }
      }
      return children;
    }

    if (exportType === "ANSWER_KEY" || exportType === "GRADING_RUBRIC") {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 160 },
          children: [
            new TextRun({
              text:
                exportType === "GRADING_RUBRIC"
                  ? `HƯỚNG DẪN CHẤM CHI TIẾT – MÃ ĐỀ ${hdr.exam_code}`
                  : `ĐÁP ÁN CHÍNH THỨC – MÃ ĐỀ ${hdr.exam_code}`,
              bold: true,
              size: 24,
              font: FONT,
            }),
          ],
        })
      );
      for (const eq of version.questions) {
        const ans =
          eq.snapshot.correct_keys.length > 0
            ? eq.snapshot.correct_keys.join(", ")
            : eq.snapshot.answer_key_text || "Xem hướng dẫn chấm";
        children.push(
          new Paragraph({
            spacing: { after: 80 },
            children: [
              new TextRun({ text: `Câu ${eq.order_index} (${eq.points}đ): `, bold: true, size: 22, font: FONT }),
              new TextRun({ text: ans, size: 22, font: FONT }),
            ],
          })
        );
        if (exportType === "GRADING_RUBRIC") {
          const detailText = eq.snapshot.rubric_text || eq.snapshot.explanation_html;
          if (detailText) {
            children.push(
              new Paragraph({
                spacing: { after: 100 },
                children: [new TextRun({ text: `   Hướng dẫn: ${detailText}`, italics: true, size: 20, font: FONT })],
              })
            );
          }
        }
      }
      return children;
    }

    if (hdr.instructions) {
      children.push(
        new Paragraph({
          spacing: { after: 120 },
          children: [new TextRun({ text: hdr.instructions, italics: true, size: 22, font: FONT })],
        })
      );
    }

    children.push(
      new Paragraph({
        spacing: { before: 60, after: 120 },
        children: [
          new TextRun({ text: "PHẦN TRẮC NGHIỆM : ", bold: true, size: 24, font: FONT }),
          new TextRun({ text: `(${exam.total_points} điểm)`, size: 24, font: FONT }),
        ],
      })
    );

    const includeAnswers =
      exportType === "EXAM_WITH_ANSWERS" || exportType === "MULTI_CODE_BUNDLE";

    for (const eq of version.questions) {
      if (eq.snapshot.passage_text) {
        children.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            spacing: { before: 80, after: 60 },
            children: [
              new TextRun({
                text: `"${eq.snapshot.passage_text}" ${eq.snapshot.scripture_citation ? `(${eq.snapshot.scripture_citation})` : ""}`,
                italics: true,
                size: 22,
                font: FONT,
              }),
            ],
          })
        );
      }

      children.push(
        new Paragraph({
          alignment: AlignmentType.JUSTIFIED,
          spacing: { before: 100, after: 60 },
          children: [
            new TextRun({ text: `Câu ${eq.order_index} (${eq.points} điểm): `, bold: true, size: 24, font: FONT }),
            new TextRun({ text: eq.snapshot.stem_html, size: 24, font: FONT }),
          ],
        })
      );

      for (const opt of eq.snapshot.options) {
        children.push(
          new Paragraph({
            indent: { left: 360 },
            spacing: { after: 40 },
            children: [
              new TextRun({
                text: `${opt.option_key}. ${opt.content_html}${opt.match_target_text ? `  ↔  ${opt.match_target_text}` : ""}`,
                bold: includeAnswers && opt.is_correct,
                size: 22,
                font: FONT,
              }),
            ],
          })
        );
      }

      if (includeAnswers) {
        const ans =
          eq.snapshot.correct_keys.length > 0
            ? eq.snapshot.correct_keys.join(", ")
            : eq.snapshot.answer_key_text || eq.snapshot.rubric_text;
        if (ans) {
          children.push(
            new Paragraph({
              indent: { left: 360 },
              spacing: { after: 80 },
              children: [
                new TextRun({ text: `→ Đáp án: ${ans}`, bold: true, italics: true, size: 20, font: FONT }),
              ],
            })
          );
        }
      }
    }

    children.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 320 },
        children: [
          new TextRun({
            text: "XIN CHÚA CHÚC LÀNH CHO EM !!!",
            bold: true,
            size: 24,
            font: FONT,
          }),
        ],
      })
    );

    return children;
  }
}

