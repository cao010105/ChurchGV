import React from "react";
import {
  Document as PdfDocument,
  Page as PdfPage,
  StyleSheet as PdfStyleSheet,
  Text as PdfText,
  View as PdfView,
  renderToBuffer,
} from "@react-pdf/renderer";
import { resolveExamHeaderConfig } from "@/modules/exams/domain/exam-header";
import type {
  ExamDetail,
  ExamVersionDetail,
} from "@/lib/services/exam-generator-service";
import type {
  ExportDocumentType,
  ExportStrategyResult,
  IExamExportStrategy,
} from "../domain/export-strategy";

const pdfStyles = PdfStyleSheet.create({
  page: {
    paddingTop: 42,
    paddingBottom: 42,
    paddingHorizontal: 46,
    fontSize: 11,
    lineHeight: 1.45,
    fontFamily: "Helvetica",
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  headerLeft: { width: "48%" },
  headerRight: { width: "48%", alignItems: "center" },
  boldLine: { fontSize: 11, fontWeight: "bold", marginBottom: 4 },
  scoreOval: {
    marginTop: 6,
    width: 110,
    height: 56,
    borderWidth: 1.2,
    borderColor: "#4a749f",
    borderRadius: 28,
    alignItems: "center",
    paddingTop: 6,
  },
  headerCenter: { textAlign: "center", marginBottom: 10, marginTop: 4 },
  churchName: { fontSize: 12, fontWeight: "bold" },
  examTitle: { fontSize: 14, fontWeight: "bold", marginTop: 4 },
  metaLine: { fontSize: 10, marginTop: 4, color: "#334155" },
  questionBlock: { marginBottom: 10 },
  questionStem: { fontSize: 11, fontWeight: "bold" },
  optionLine: { fontSize: 10.5, marginLeft: 14, marginTop: 2 },
  answerNote: { fontSize: 9.5, marginLeft: 14, marginTop: 3, color: "#065f46" },
  footer: {
    position: "absolute",
    bottom: 20,
    left: 46,
    right: 46,
    textAlign: "center",
    fontSize: 9,
    color: "#64748b",
  },
});

export class PdfExportStrategy implements IExamExportStrategy {
  readonly format = "PDF" as const;

  async generate(
    exam: ExamDetail,
    versions: readonly ExamVersionDetail[],
    exportType: ExportDocumentType
  ): Promise<ExportStrategyResult> {
    const includeAnswers =
      exportType === "EXAM_WITH_ANSWERS" ||
      exportType === "ANSWER_KEY" ||
      exportType === "GRADING_RUBRIC" ||
      exportType === "MULTI_CODE_BUNDLE";

    const pdfElement = React.createElement(
      PdfDocument,
      { title: exam.title },
      versions.map((ver) => {
        const hdr = resolveExamHeaderConfig(exam, ver);
        return React.createElement(
          PdfPage,
          { key: ver.id, size: "A4", style: pdfStyles.page },
          React.createElement(
            PdfView,
            { style: pdfStyles.headerRow },
            React.createElement(
              PdfView,
              { style: pdfStyles.headerLeft },
              React.createElement(PdfText, { style: pdfStyles.boldLine }, hdr.diocese_name),
              React.createElement(PdfText, { style: pdfStyles.boldLine }, hdr.church_name),
              React.createElement(PdfText, { style: pdfStyles.boldLine }, hdr.exam_date_label)
            ),
            exportType !== "ANSWER_KEY" &&
              exportType !== "GRADING_RUBRIC" &&
              hdr.show_student_box &&
              React.createElement(
                PdfView,
                { style: pdfStyles.headerRight },
                React.createElement(PdfText, { style: pdfStyles.boldLine }, "Ten Thanh, Ho va Ten"),
                React.createElement(PdfText, { style: pdfStyles.boldLine }, "........................................"),
                React.createElement(
                  PdfText,
                  { style: pdfStyles.boldLine },
                  hdr.class_name.toLowerCase().startsWith("lớp")
                    ? hdr.class_name
                    : `Lop ${hdr.class_name}`
                ),
                React.createElement(
                  PdfView,
                  { style: pdfStyles.scoreOval },
                  React.createElement(PdfText, { style: pdfStyles.boldLine }, "DIEM")
                )
              )
          ),
          React.createElement(
            PdfView,
            { style: pdfStyles.headerCenter },
            React.createElement(PdfText, { style: pdfStyles.examTitle }, hdr.exam_title.toUpperCase())
          ),
          ver.questions.map((eq) =>
            React.createElement(
              PdfView,
              { key: eq.id, style: pdfStyles.questionBlock, wrap: false },
              React.createElement(
                PdfText,
                { style: pdfStyles.questionStem },
                `Cau ${eq.order_index} (${eq.points}d): ${eq.snapshot.stem_html}`
              ),
              exportType !== "ANSWER_KEY" &&
                eq.snapshot.options.map((o) =>
                  React.createElement(
                    PdfText,
                    { key: o.option_key, style: pdfStyles.optionLine },
                    `${o.option_key}. ${o.content_html}`
                  )
                ),
              includeAnswers &&
                React.createElement(
                  PdfText,
                  { style: pdfStyles.answerNote },
                  `Dap an: ${
                    eq.snapshot.correct_keys.length > 0
                      ? eq.snapshot.correct_keys.join(", ")
                      : eq.snapshot.answer_key_text || eq.snapshot.rubric_text || "Tu luan"
                  }`
                )
            )
          ),
          React.createElement(
            PdfText,
            {
              style: {
                marginTop: 22,
                textAlign: "center",
                fontSize: 11,
                fontWeight: "bold",
              },
            },
            "XIN CHUA CHUC LANH CHO EM !!!"
          ),
          React.createElement(PdfText, {
            style: pdfStyles.footer,
            fixed: true,
            render: ({ pageNumber, totalPages }) =>
              `Trang ${pageNumber} / ${totalPages}`,
          })
        );
      })
    );

    const buffer = Buffer.from(await renderToBuffer(pdfElement));
    return {
      buffer,
      extension: "pdf",
      contentType: "application/pdf",
    };
  }
}

