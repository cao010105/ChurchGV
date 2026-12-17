import ExcelJS from "exceljs";
import { resolveFixedSubject } from "@/lib/constants/subjects";
import { getTableStore } from "@/lib/db";
import { curriculumRepo } from "@/lib/db/curriculum-repositories";
import { computeQuestionHash, questionsRepo } from "@/lib/db/question-repositories";
import { classesRepo, subjectsRepo } from "@/lib/db/repositories";
import { assertPermission } from "@/lib/rbac/authorization";
import { createId, nowIso } from "@/lib/utils";
import { createQuestionSchema } from "@/lib/validators/phase2";
import {
  excelTemplateService,
  MAIN_SHEET_NAME,
} from "@/modules/imports/application/excel-template-service";
import {
  buildLessonCode,
  formatLessonLabel,
} from "@/modules/questions/application/question-lesson-service";
import type {
  ActorContext,
  DifficultyLevel,
  ImportBatchRecord,
  LessonRecord,
  QuestionType,
} from "@/types/domain";
import { createQuestion } from "./question-service";

export interface RawImportRow {
  rowNumber: number;
  department_code?: string;
  department_name?: string;
  class_code: string;
  class_name?: string;
  subject_code: string;
  subject_name?: string;
  topic_code?: string;
  topic_name?: string;
  lesson_codes?: string;
  lesson_names?: string;
  question_type: string;
  difficulty_level: string;
  stem_html: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  option_e?: string;
  correct_answer: string;
  explanation_html: string;
  suggested_points: string;
  source_reference: string;
  passage_text: string;
  scripture_citation: string;
  notes?: string;
  format?: "V2_HIERARCHICAL" | "LEGACY";
}

export interface ValidatedImportRow {
  rowNumber: number;
  raw: RawImportRow;
  valid: boolean;
  isDuplicate: boolean;
  errors: string[];
  resolved?: {
    department_id: string;
    department_name: string;
    class_id: string;
    class_name: string;
    subject_id: string;
    subject_name: string;
    topic_id: string;
    topic_name: string;
    lesson_ids: string[];
    lesson_labels: string[];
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
  return excelTemplateService.generateDynamicTemplateBuffer();
}

function buildQuestionPayloadFromRow(
  raw: RawImportRow,
  resolved: {
    department_id: string;
    class_id: string;
    subject_id: string;
    topic_id: string;
    lesson_ids: string[];
  },
  submitImmediately: boolean,
  requireLessons: boolean,
  requireTopic = false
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
    ["A", raw.option_a ?? ""],
    ["B", raw.option_b ?? ""],
    ["C", raw.option_c ?? ""],
    ["D", raw.option_d ?? ""],
    ["E", raw.option_e ?? ""],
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
    department_id: resolved.department_id,
    class_id: resolved.class_id,
    subject_id: resolved.subject_id,
    lesson_id: resolved.lesson_ids[0] ?? "",
    lesson_ids: resolved.lesson_ids,
    require_lessons: requireLessons,
    topic_id: resolved.topic_id,
    require_topic: requireTopic,
    question_type: qType,
    difficulty_level: diff,
    stem_html: raw.stem_html.trim(),
    passage_text: (raw.passage_text ?? "").trim(),
    scripture_citation: (raw.scripture_citation ?? "").trim(),
    options,
    answer_key_text: raw.correct_answer.trim(),
    explanation_html: (raw.explanation_html ?? "").trim(),
    rubric_text:
      qType === "SHORT_ESSAY" || qType === "LONG_ESSAY"
        ? (raw.explanation_html ?? "").trim() || raw.correct_answer.trim()
        : "",
    suggested_points: Number(raw.suggested_points) || 1,
    source_reference: (raw.source_reference ?? "").trim(),
    notes: (raw.notes ?? "").trim() || "Nhập hàng loạt từ Excel",
    image_url: "",
    submit_immediately: submitImmediately,
  };
}

function normalizeHeaderKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[\s_-]+/g, "");
}

function cellToString(val: unknown): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "object" && "text" in (val as Record<string, unknown>)) {
    return String((val as { text?: unknown }).text ?? "").trim();
  }
  if (typeof val === "object" && "result" in (val as Record<string, unknown>)) {
    return String((val as { result?: unknown }).result ?? "").trim();
  }
  return String(val).trim();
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

    const headers = parseCsvLine(lines[0]).map(normalizeHeaderKey);
    const isV2 =
      headers.includes("manganh") ||
      headers.includes("malop") ||
      headers.includes("mabaihoc");

    for (let i = 1; i < lines.length; i++) {
      const vals = parseCsvLine(lines[i]);
      const getAny = (...keys: string[]) => {
        for (const k of keys) {
          const idx = headers.indexOf(normalizeHeaderKey(k));
          if (idx >= 0 && vals[idx] !== undefined) return vals[idx].trim();
        }
        return "";
      };
      const stem = getAny("NoiDungCauHoi", "stem_html");
      const classCode = getAny("MaLop", "class_code");
      if (!stem && !classCode && !getAny("MaNganh", "department_code")) continue;

      rows.push({
        rowNumber: i + 1,
        department_code: getAny("MaNganh", "department_code"),
        department_name: getAny("TenNganh", "department_name"),
        class_code: classCode,
        class_name: getAny("TenLop", "class_name"),
        subject_code: getAny("MaMonHoc", "subject_code"),
        subject_name: getAny("TenMonHoc", "subject_name"),
        topic_code: getAny("MaChuDe", "topic_code"),
        topic_name: getAny("TenChuDe", "topic_name"),
        lesson_codes: getAny("MaBaiHoc", "lesson_codes", "lesson_code"),
        lesson_names: getAny("TenBaiHoc", "lesson_names"),
        question_type: getAny("LoaiCauHoi", "question_type"),
        difficulty_level: getAny("MucDo", "difficulty_level"),
        stem_html: stem,
        option_a: getAny("DapAnA", "option_a"),
        option_b: getAny("DapAnB", "option_b"),
        option_c: getAny("DapAnC", "option_c"),
        option_d: getAny("DapAnD", "option_d"),
        option_e: getAny("DapAnE", "option_e"),
        correct_answer: getAny("DapAnDung", "correct_answer"),
        explanation_html: getAny("GiaiThich", "explanation_html"),
        suggested_points: getAny("DiemMacDinh", "suggested_points") || "1",
        source_reference: getAny("NguonThamKhao", "source_reference"),
        passage_text: getAny("DoanTrich", "passage_text"),
        scripture_citation: getAny("TrichDanKinhThanh", "scripture_citation"),
        notes: getAny("GhiChu", "notes"),
        format: isV2 ? "V2_HIERARCHICAL" : "LEGACY",
      });
    }
    return rows;
  }

  // Excel .xlsx
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

  // Prefer DANH_SACH_CAU_HOI (new 6-sheet template), fall back to QuestionsImport or first sheet
  const sheet =
    workbook.getWorksheet(MAIN_SHEET_NAME) ??
    workbook.getWorksheet("QuestionsImport") ??
    workbook.worksheets[0];
  if (!sheet) return [];

  const headerMap = new Map<string, number>();
  sheet.getRow(1).eachCell((cell, colNumber) => {
    headerMap.set(normalizeHeaderKey(cellToString(cell.value)), colNumber);
  });

  const isV2 =
    sheet.name === MAIN_SHEET_NAME ||
    headerMap.has("manganh") ||
    headerMap.has("mabaihoc");

  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const getAny = (...keys: string[]) => {
      for (const k of keys) {
        const col = headerMap.get(normalizeHeaderKey(k));
        if (col) {
          return cellToString(row.getCell(col).value);
        }
      }
      return "";
    };
    const stem = getAny("NoiDungCauHoi", "stem_html");
    const classCode = getAny("MaLop", "class_code");
    const deptCode = getAny("MaNganh", "department_code");
    const subCode = getAny("MaMonHoc", "subject_code");
    if (!stem && !classCode && !deptCode && !subCode) return;

    rows.push({
      rowNumber,
      department_code: deptCode,
      department_name: getAny("TenNganh", "department_name"),
      class_code: classCode,
      class_name: getAny("TenLop", "class_name"),
      subject_code: subCode,
      subject_name: getAny("TenMonHoc", "subject_name"),
      topic_code: getAny("MaChuDe", "topic_code"),
      topic_name: getAny("TenChuDe", "topic_name"),
      lesson_codes: getAny("MaBaiHoc", "lesson_codes", "lesson_code"),
      lesson_names: getAny("TenBaiHoc", "lesson_names"),
      question_type: getAny("LoaiCauHoi", "question_type"),
      difficulty_level: getAny("MucDo", "difficulty_level"),
      stem_html: stem,
      option_a: getAny("DapAnA", "option_a"),
      option_b: getAny("DapAnB", "option_b"),
      option_c: getAny("DapAnC", "option_c"),
      option_d: getAny("DapAnD", "option_d"),
      option_e: getAny("DapAnE", "option_e"),
      correct_answer: getAny("DapAnDung", "correct_answer"),
      explanation_html: getAny("GiaiThich", "explanation_html"),
      suggested_points: getAny("DiemMacDinh", "suggested_points") || "1",
      source_reference: getAny("NguonThamKhao", "source_reference"),
      passage_text: getAny("DoanTrich", "passage_text"),
      scripture_citation: getAny("TrichDanKinhThanh", "scripture_citation"),
      notes: getAny("GhiChu", "notes"),
      format: isV2 ? "V2_HIERARCHICAL" : "LEGACY",
    });
  });

  return rows;
}

export async function validateImportRows(
  actor: ActorContext | null,
  rawRows: RawImportRow[],
  options?: { requireLessons?: boolean; requireTopic?: boolean }
): Promise<ValidatedImportRow[]> {
  assertPermission(actor, "questions", "CREATE");

  const [allClasses, subjects, lessons, topics, existingQuestions] = await Promise.all([
    classesRepo.list(),
    subjectsRepo.list(),
    curriculumRepo.listLessons(),
    curriculumRepo.listTopics(),
    questionsRepo.listQuestions(),
  ]);

  const classByCode = new Map(allClasses.map((c) => [c.code.toUpperCase(), c]));
  const classById = new Map(allClasses.map((c) => [c.id, c]));
  const subjectByCode = new Map(subjects.map((s) => [s.code.toUpperCase(), s]));
  const topicByCode = new Map(topics.map((t) => [t.code.toUpperCase(), t]));
  const topicById = new Map(topics.map((t) => [t.id, t]));

  // Build lesson lookup by deterministic MaBaiHoc (CLASS_CODE_BAI_01) AND by lesson.id
  const lessonByCode = new Map<string, LessonRecord>();
  const lessonById = new Map<string, LessonRecord>();
  for (const l of lessons) {
    lessonById.set(l.id, l);
    lessonByCode.set(l.id.toUpperCase(), l);
    const cls = classById.get(l.class_id);
    if (cls) {
      const code = buildLessonCode(cls.code, l.lesson_number, l.id).toUpperCase();
      lessonByCode.set(code, l);
    }
  }

  const existingHashes = new Set(existingQuestions.map((q) => q.content_hash));
  const seenInBatch = new Set<string>();

  return rawRows.map((raw) => {
    const errors: string[] = [];
    const isV2 = raw.format === "V2_HIERARCHICAL" || Boolean(raw.department_code) || Boolean(raw.lesson_codes);
    const mustHaveLessons = Boolean(options?.requireLessons) || (isV2 && lessons.length > 0);

    // 1. Validate Department (when provided or V2)
    const deptCodeClean = (raw.department_code ?? "").trim().toUpperCase();
    const dept = deptCodeClean ? classByCode.get(deptCodeClean) : undefined;
    if (deptCodeClean) {
      if (!dept) {
        errors.push(`Không tìm thấy Mã Ngành "${raw.department_code}".`);
      } else if (dept.status !== "ACTIVE") {
        errors.push(`Ngành "${dept.name}" hiện không còn hoạt động.`);
      }
    } else if (isV2) {
      errors.push("Thiếu Mã Ngành (MaNganh).");
    }

    // 2. Validate Class & Department ownership
    const classCodeClean = (raw.class_code ?? "").trim().toUpperCase();
    const cls = classCodeClean ? classByCode.get(classCodeClean) : undefined;
    if (!classCodeClean) {
      errors.push("Thiếu Mã Lớp (MaLop).");
    } else if (!cls) {
      errors.push(`Không tìm thấy Mã Lớp "${raw.class_code}".`);
    } else if (cls.status !== "ACTIVE") {
      errors.push(`Lớp "${cls.name}" hiện không còn hoạt động.`);
    } else if (dept && cls.node_type === "CLASS" && cls.parent_id && cls.parent_id !== dept.id) {
      errors.push(`Lớp "${cls.name}" không thuộc Ngành "${dept.name}".`);
    }

    // 3. Validate Subject (NEVER auto-assign when missing!)
    const subCodeClean = (raw.subject_code ?? "").trim().toUpperCase();
    const fixedSub = subCodeClean ? resolveFixedSubject(subCodeClean) : null;
    const sub = subCodeClean
      ? (subjectByCode.get(subCodeClean) ?? fixedSub ?? undefined)
      : undefined;
    if (!subCodeClean) {
      errors.push(
        "Thiếu Mã Môn học (MaMonHoc: GIAO_LY hoặc KINH_THANH). Không tự động gán môn học."
      );
    } else if (!sub) {
      errors.push(
        `Mã Môn học "${raw.subject_code}" không hợp lệ. Chỉ chấp nhận GIAO_LY (Giáo lý) hoặc KINH_THANH (Kinh Thánh).`
      );
    }

    // 3b. Validate Topic (MaChuDe) strictly matching Subject
    const topicCodeClean = (raw.topic_code ?? "").trim().toUpperCase();
    const resolvedTopic = topicCodeClean
      ? (topicByCode.get(topicCodeClean) ?? topicById.get(raw.topic_code!.trim()))
      : undefined;
    if (options?.requireTopic && !topicCodeClean) {
      errors.push("Thiếu Mã Chủ đề (MaChuDe). Không tự động gán chủ đề.");
    } else if (topicCodeClean) {
      if (!resolvedTopic) {
        errors.push(`Không tìm thấy Mã Chủ đề "${raw.topic_code}".`);
      } else if (resolvedTopic.status !== "ACTIVE") {
        errors.push(`Chủ đề "${resolvedTopic.name}" đã tạm ngưng hoạt động.`);
      } else if (sub && resolvedTopic.subject_id !== sub.id) {
        errors.push(
          `Chủ đề "${resolvedTopic.name}" không thuộc Môn học "${sub.name}". Không thể gắn chéo giữa Giáo lý và Kinh Thánh.`
        );
      }
    }

    // 4. Validate Lessons (supports multiple codes separated by ';')
    const rawLessonCodes = (raw.lesson_codes ?? "")
      .split(";")
      .map((s) => s.trim())
      .filter(Boolean);
    const uniqueLessonCodes = Array.from(new Set(rawLessonCodes.map((s) => s.toUpperCase())));
    const resolvedLessons: LessonRecord[] = [];

    if (mustHaveLessons && uniqueLessonCodes.length === 0) {
      errors.push("Thiếu Mã Bài học (MaBaiHoc). Bắt buộc nhập ít nhất 1 bài học.");
    } else {
      for (const code of uniqueLessonCodes) {
        const found = lessonByCode.get(code) ?? lessonById.get(code);
        if (!found) {
          errors.push(`Không tìm thấy Mã Bài học "${code}".`);
          continue;
        }
        if (found.status !== "ACTIVE") {
          errors.push(`Bài học "${formatLessonLabel(found)}" đã tạm ngưng hoạt động.`);
          continue;
        }
        if (cls && found.class_id !== cls.id) {
          errors.push(
            `Bài học "${code}" (${formatLessonLabel(found)}) không thuộc Lớp "${cls.name}".`
          );
          continue;
        }
        if (!resolvedLessons.some((x) => x.id === found.id)) {
          resolvedLessons.push(found);
        }
      }
    }

    // 5. Validate Points
    const pts = Number(raw.suggested_points);
    if (!Number.isFinite(pts) || pts <= 0) {
      errors.push("Điểm mặc định (DiemMacDinh) phải là số lớn hơn 0.");
    }

    // 6. Validate Content / Options / Answer Key via Zod
    let isDuplicate = false;
    const resolvedDept =
      cls?.node_type === "CLASS"
        ? (dept ?? (cls.parent_id ? classById.get(cls.parent_id) : undefined))
        : undefined;

    if (cls && sub) {
      const payload = buildQuestionPayloadFromRow(
        raw,
        {
          department_id: resolvedDept?.id ?? "",
          class_id: cls.id,
          subject_id: sub.id,
          topic_id: resolvedTopic?.id ?? "",
          lesson_ids: resolvedLessons.map((l) => l.id),
        },
        false,
        false,
        false
      );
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
              department_id: resolvedDept?.id ?? "",
              department_name: resolvedDept?.name ?? "",
              class_id: cls.id,
              class_name: cls.name,
              subject_id: sub.id,
              subject_name: sub.name,
              topic_id: resolvedTopic?.id ?? "",
              topic_name: resolvedTopic?.name ?? "",
              lesson_ids: resolvedLessons.map((l) => l.id),
              lesson_labels: resolvedLessons.map((l) => formatLessonLabel(l)),
              question_type: raw.question_type.trim().toUpperCase() as QuestionType,
              difficulty_level:
                raw.difficulty_level.trim().toUpperCase() as DifficultyLevel,
            }
          : undefined,
    };
  });
}

/**
 * Commits validated rows into DRAFT or PENDING (NEVER APPROVED!).
 * Records an ImportBatches audit row and prevents double-submit via idempotencyKey.
 */
export async function commitBulkImportRows(
  actor: ActorContext | null,
  rawRows: RawImportRow[],
  options: {
    submitToApproval: boolean;
    skipDuplicates: boolean;
    mode?: "VALID_ONLY" | "ALL_OR_NOTHING";
    fileName?: string;
    idempotencyKey?: string;
    requireLessons?: boolean;
    requireTopic?: boolean;
  }
) {
  const active = assertPermission(actor, "questions", "CREATE");
  if (options.submitToApproval) {
    assertPermission(active, "questions", "SUBMIT");
  }

  const store = getTableStore();
  const mode = options.mode ?? "VALID_ONLY";

  // Anti-double-submit idempotency check
  if (options.idempotencyKey) {
    const existingBatches = await store.getAll("ImportBatches");
    const dup = existingBatches.find(
      (b) =>
        b.idempotency_key === options.idempotencyKey &&
        b.imported_by === active.user.id
    );
    if (dup) {
      throw new Error(
        "Đợt nhập file này đã được xử lý trước đó. Vui lòng không nhấn xác nhận nhiều lần."
      );
    }
  }

  const validated = await validateImportRows(active, rawRows, {
    requireLessons: options.requireLessons,
    requireTopic: options.requireTopic,
  });

  const invalidRows = validated.filter((r) => !r.valid);
  if (mode === "ALL_OR_NOTHING" && invalidRows.length > 0) {
    throw new Error(
      `Chế độ nhập toàn bộ bị dừng vì có ${invalidRows.length} dòng lỗi (dòng ${invalidRows
        .slice(0, 5)
        .map((r) => r.rowNumber)
        .join(", ")}...). Vui lòng sửa lỗi trước khi nhập.`
    );
  }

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
      {
        department_id: row.resolved.department_id,
        class_id: row.resolved.class_id,
        subject_id: row.resolved.subject_id,
        topic_id: row.resolved.topic_id,
        lesson_ids: row.resolved.lesson_ids,
      },
      options.submitToApproval,
      Boolean(options.requireLessons),
      Boolean(options.requireTopic)
    );
    const created = await createQuestion(active, payload, { batchImportId });
    createdIds.push(created.id);
  }

  const batchRecord: ImportBatchRecord = {
    id: batchImportId,
    file_name: options.fileName ?? "import.xlsx",
    imported_by: active.user.id,
    total_rows: validated.length,
    valid_rows: validated.filter((r) => r.valid).length,
    imported_rows: createdIds.length,
    error_rows: skippedRows.length,
    mode,
    status:
      createdIds.length === 0
        ? "FAILED"
        : skippedRows.length > 0
          ? "PARTIAL"
          : "COMPLETED",
    idempotency_key: options.idempotencyKey ?? batchImportId,
    summary_json: JSON.stringify({
      importedCount: createdIds.length,
      skippedCount: skippedRows.length,
    }),
    created_at: nowIso(),
  };

  await store.insert("ImportBatches", {
    ...batchRecord,
    total_rows: String(batchRecord.total_rows),
    valid_rows: String(batchRecord.valid_rows),
    imported_rows: String(batchRecord.imported_rows),
    error_rows: String(batchRecord.error_rows),
  });

  return {
    batchImportId,
    importedCount: createdIds.length,
    skippedCount: skippedRows.length,
    createdIds,
    skippedRows,
  };
}
