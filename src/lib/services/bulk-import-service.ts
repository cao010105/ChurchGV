import ExcelJS from "exceljs";
import { classesRepo, subjectsRepo } from "@/lib/db/repositories";
import { computeQuestionHash, questionsRepo } from "@/lib/db/question-repositories";
import { assertPermission } from "@/lib/rbac/authorization";
import { createId } from "@/lib/utils";
import { createQuestionSchema } from "@/lib/validators/phase2";
import type { ActorContext, DifficultyLevel, QuestionType } from "@/types/domain";
import { createQuestion } from "./question-service";

export interface RawImportRow {
  rowNumber: number;
  class_code: string;
  subject_code: string;
  question_type: string;
  difficulty_level: string;
  stem_html: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
  explanation_html: string;
  suggested_points: string;
  source_reference: string;
  passage_text: string;
  scripture_citation: string;
}

export interface ValidatedImportRow {
  rowNumber: number;
  raw: RawImportRow;
  valid: boolean;
  isDuplicate: boolean;
  errors: string[];
  resolved?: {
    class_id: string;
    subject_id: string;
    question_type: QuestionType;
    difficulty_level: DifficultyLevel;
  };
}

export const IMPORT_COLUMNS = [
  { header: "class_code", key: "class_code", width: 16 },
  { header: "subject_code", key: "subject_code", width: 16 },
  { header: "question_type", key: "question_type", width: 20 },
  { header: "difficulty_level", key: "difficulty_level", width: 16 },
  { header: "stem_html", key: "stem_html", width: 45 },
  { header: "option_a", key: "option_a", width: 24 },
  { header: "option_b", key: "option_b", width: 24 },
  { header: "option_c", key: "option_c", width: 24 },
  { header: "option_d", key: "option_d", width: 24 },
  { header: "correct_answer", key: "correct_answer", width: 18 },
  { header: "explanation_html", key: "explanation_html", width: 32 },
  { header: "suggested_points", key: "suggested_points", width: 14 },
  { header: "source_reference", key: "source_reference", width: 26 },
  { header: "passage_text", key: "passage_text", width: 30 },
  { header: "scripture_citation", key: "scripture_citation", width: 20 },
] as const;

export async function generateImportTemplateBuffer(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("QuestionsImport");
  sheet.columns = IMPORT_COLUMNS.map((c) => ({
    header: c.header,
    key: c.key,
    width: c.width,
  }));

  sheet.getRow(1).font = { bold: true };
  sheet.addRow({
    class_code: "THIEU",
    subject_code: "GL_CAN_BAN",
    question_type: "SINGLE_CHOICE",
    difficulty_level: "REMEMBER",
    stem_html: "Có bao nhiêu Bí tích trong Giáo hội Công giáo?",
    option_a: "5 Bí tích",
    option_b: "7 Bí tích",
    option_c: "10 Bí tích",
    option_d: "12 Bí tích",
    correct_answer: "B",
    explanation_html: "Giáo hội Công giáo có 7 Bí tích do Chúa Giêsu thiết lập.",
    suggested_points: "1",
    source_reference: "Sách Giáo Lý Công Giáo số 1113",
    passage_text: "",
    scripture_citation: "",
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

function buildQuestionPayloadFromRow(
  raw: RawImportRow,
  classId: string,
  subjectId: string,
  submitImmediately: boolean
) {
  const qType = raw.question_type.trim().toUpperCase() as QuestionType;
  const diff = raw.difficulty_level.trim().toUpperCase() as DifficultyLevel;
  const correctKeys = raw.correct_answer
    .split(/[,;|]/)
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);

  const options: Array<{
    option_key: string;
    content_html: string;
    match_target_text: string;
    is_correct: boolean;
    sort_order: number;
  }> = [];

  const rawOpts: Array<[string, string]> = [
    ["A", raw.option_a],
    ["B", raw.option_b],
    ["C", raw.option_c],
    ["D", raw.option_d],
  ];

  if (qType === "SINGLE_CHOICE" || qType === "MULTIPLE_CHOICE" || qType === "TRUE_FALSE") {
    rawOpts.forEach(([key, val], idx) => {
      if (val.trim()) {
        options.push({
          option_key: key,
          content_html: val.trim(),
          match_target_text: "",
          is_correct: correctKeys.includes(key),
          sort_order: idx + 1,
        });
      }
    });
  } else if (qType === "MATCHING") {
    rawOpts.forEach(([key, val], idx) => {
      if (val.includes("=>")) {
        const [left, right] = val.split("=>");
        options.push({
          option_key: key,
          content_html: (left ?? "").trim(),
          match_target_text: (right ?? "").trim(),
          is_correct: true,
          sort_order: idx + 1,
        });
      }
    });
  }

  return {
    class_id: classId,
    subject_id: subjectId,
    question_type: qType,
    difficulty_level: diff,
    stem_html: raw.stem_html.trim(),
    passage_text: raw.passage_text.trim(),
    scripture_citation: raw.scripture_citation.trim(),
    options,
    answer_key_text: raw.correct_answer.trim(),
    explanation_html: raw.explanation_html.trim(),
    rubric_text:
      qType === "SHORT_ESSAY" || qType === "LONG_ESSAY"
        ? raw.explanation_html.trim() || raw.correct_answer.trim()
        : "",
    suggested_points: Number(raw.suggested_points) || 1,
    source_reference: raw.source_reference.trim(),
    notes: "Nhập hàng loạt từ Excel/CSV",
    image_url: "",
    submit_immediately: submitImmediately,
  };
}

export async function parseExcelOrCsvBuffer(
  buffer: Buffer,
  fileName: string
): Promise<RawImportRow[]> {
  const rows: RawImportRow[] = [];
  const lower = fileName.toLowerCase();

  if (lower.endsWith(".csv")) {
    const text = buffer.toString("utf8").replace(/^\uFEFF/, "");
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) return [];

    const parseCsvLine = (line: string): string[] => {
      const cells: string[] = [];
      let current = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"' && line[i + 1] === '"') {
          current += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = !inQuotes;
        } else if (ch === "," && !inQuotes) {
          cells.push(current);
          current = "";
        } else {
          current += ch;
        }
      }
      cells.push(current);
      return cells;
    };

    const headers = parseCsvLine(lines[0]).map((h) => h.trim().toLowerCase());
    for (let i = 1; i < lines.length; i++) {
      const vals = parseCsvLine(lines[i]);
      const get = (key: string) => {
        const idx = headers.indexOf(key);
        return idx >= 0 ? (vals[idx] ?? "").trim() : "";
      };
      rows.push({
        rowNumber: i + 1,
        class_code: get("class_code"),
        subject_code: get("subject_code"),
        question_type: get("question_type"),
        difficulty_level: get("difficulty_level"),
        stem_html: get("stem_html"),
        option_a: get("option_a"),
        option_b: get("option_b"),
        option_c: get("option_c"),
        option_d: get("option_d"),
        correct_answer: get("correct_answer"),
        explanation_html: get("explanation_html"),
        suggested_points: get("suggested_points") || "1",
        source_reference: get("source_reference"),
        passage_text: get("passage_text"),
        scripture_citation: get("scripture_citation"),
      });
    }
    return rows;
  }

  // Excel .xlsx
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  const sheet = workbook.worksheets[0];
  if (!sheet) return [];

  const headerMap = new Map<string, number>();
  sheet.getRow(1).eachCell((cell, colNumber) => {
    headerMap.set(String(cell.value ?? "").trim().toLowerCase(), colNumber);
  });

  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const get = (key: string) => {
      const col = headerMap.get(key);
      if (!col) return "";
      const val = row.getCell(col).value;
      if (val && typeof val === "object" && "text" in val) {
        return String((val as { text?: unknown }).text ?? "").trim();
      }
      return String(val ?? "").trim();
    };
    const stem = get("stem_html");
    if (!stem && !get("class_code") && !get("subject_code")) return;

    rows.push({
      rowNumber,
      class_code: get("class_code"),
      subject_code: get("subject_code"),
      question_type: get("question_type"),
      difficulty_level: get("difficulty_level"),
      stem_html: stem,
      option_a: get("option_a"),
      option_b: get("option_b"),
      option_c: get("option_c"),
      option_d: get("option_d"),
      correct_answer: get("correct_answer"),
      explanation_html: get("explanation_html"),
      suggested_points: get("suggested_points") || "1",
      source_reference: get("source_reference"),
      passage_text: get("passage_text"),
      scripture_citation: get("scripture_citation"),
    });
  });

  return rows;
}

export async function validateImportRows(
  actor: ActorContext | null,
  rawRows: RawImportRow[]
): Promise<ValidatedImportRow[]> {
  assertPermission(actor, "questions", "CREATE");

  const [classes, subjects, existingQuestions] = await Promise.all([
    classesRepo.list(),
    subjectsRepo.list(),
    questionsRepo.listQuestions(),
  ]);

  const classByCode = new Map(classes.map((c) => [c.code.toUpperCase(), c]));
  const subjectByCode = new Map(subjects.map((s) => [s.code.toUpperCase(), s]));
  const existingHashes = new Set(existingQuestions.map((q) => q.content_hash));
  const seenInBatch = new Set<string>();

  return rawRows.map((raw) => {
    const errors: string[] = [];
    const cls = classByCode.get(raw.class_code.trim().toUpperCase());
    const sub = subjectByCode.get(raw.subject_code.trim().toUpperCase());

    if (!cls) errors.push(`Không tìm thấy mã ngành/lớp '${raw.class_code}'.`);
    if (!sub) errors.push(`Không tìm thấy mã môn học '${raw.subject_code}'.`);

    let isDuplicate = false;
    if (cls && sub) {
      const payload = buildQuestionPayloadFromRow(raw, cls.id, sub.id, false);
      const parsed = createQuestionSchema.safeParse(payload);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          errors.push(issue.message);
        }
      }
      const hash = computeQuestionHash(raw.stem_html, sub.id, cls.id);
      if (existingHashes.has(hash) || seenInBatch.has(hash)) {
        isDuplicate = true;
      }
      seenInBatch.add(hash);
    }

    return {
      rowNumber: raw.rowNumber,
      raw,
      valid: errors.length === 0,
      isDuplicate,
      errors,
      resolved:
        cls && sub
          ? {
              class_id: cls.id,
              subject_id: sub.id,
              question_type: raw.question_type.trim().toUpperCase() as QuestionType,
              difficulty_level:
                raw.difficulty_level.trim().toUpperCase() as DifficultyLevel,
            }
          : undefined,
    };
  });
}

/**
 * Commits validated rows into DRAFT or PENDING (never APPROVED!).
 */
export async function commitBulkImportRows(
  actor: ActorContext | null,
  rawRows: RawImportRow[],
  options: { submitToApproval: boolean; skipDuplicates: boolean }
) {
  const active = assertPermission(actor, "questions", "CREATE");
  if (options.submitToApproval) {
    assertPermission(active, "questions", "SUBMIT");
  }

  const validated = await validateImportRows(active, rawRows);
  const batchImportId = createId("imp");
  const createdIds: string[] = [];
  const skippedRows: Array<{ rowNumber: number; reason: string }> = [];

  for (const row of validated) {
    if (!row.valid || !row.resolved) {
      skippedRows.push({
        rowNumber: row.rowNumber,
        reason: row.errors.join("; "),
      });
      continue;
    }
    if (row.isDuplicate && options.skipDuplicates) {
      skippedRows.push({
        rowNumber: row.rowNumber,
        reason: "Trùng lặp nội dung với ngân hàng hiện có.",
      });
      continue;
    }

    const payload = buildQuestionPayloadFromRow(
      row.raw,
      row.resolved.class_id,
      row.resolved.subject_id,
      options.submitToApproval
    );
    const created = await createQuestion(active, payload, { batchImportId });
    createdIds.push(created.id);
  }

  return {
    batchImportId,
    importedCount: createdIds.length,
    skippedCount: skippedRows.length,
    createdIds,
    skippedRows,
  };
}

