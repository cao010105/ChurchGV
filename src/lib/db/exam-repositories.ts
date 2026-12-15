import { createId, nowIso, toBool, toNumber } from "@/lib/utils";
import type {
  ExamQuestionRecord,
  ExamRecord,
  ExamSelectionMode,
  ExamStatus,
  ExamType,
  ExamVersionRecord,
} from "@/types/domain";
import { getTableStore } from "./index";
import type { RowObject } from "./store";

function parseExam(r: RowObject): ExamRecord {
  return {
    id: r.id,
    code: r.code,
    title: r.title,
    class_id: r.class_id,
    subject_id: r.subject_id,
    school_year_id: r.school_year_id || "",
    term_id: r.term_id || "",
    blueprint_id: r.blueprint_id || "",
    template_id: r.template_id || "",
    exam_type: (r.exam_type || "CUSTOM") as ExamType,
    exam_date: r.exam_date || "",
    duration_minutes: toNumber(r.duration_minutes, 45),
    total_points: toNumber(r.total_points, 10),
    selection_mode: (r.selection_mode || "AUTO") as ExamSelectionMode,
    avoid_recent_reuse: toBool(r.avoid_recent_reuse),
    status: (r.status || "DRAFT") as ExamStatus,
    current_version_id: r.current_version_id || "",
    created_at: r.created_at,
    updated_at: r.updated_at,
    created_by: r.created_by,
    updated_by: r.updated_by,
  };
}

function parseExamVersion(r: RowObject): ExamVersionRecord {
  return {
    id: r.id,
    exam_id: r.exam_id,
    version_number: toNumber(r.version_number, 1),
    exam_code: r.exam_code || "001",
    header_config_json: r.header_config_json || "{}",
    blueprint_snapshot_json: r.blueprint_snapshot_json || "{}",
    validation_report_json: r.validation_report_json || "{}",
    is_locked: toBool(r.is_locked),
    created_at: r.created_at,
    created_by: r.created_by,
  };
}

function parseExamQuestion(r: RowObject): ExamQuestionRecord {
  return {
    id: r.id,
    exam_version_id: r.exam_version_id,
    source_question_id: r.source_question_id,
    source_question_version_id: r.source_question_version_id,
    order_index: toNumber(r.order_index, 1),
    section_title: r.section_title || "",
    points: toNumber(r.points, 1),
    question_snapshot_json: r.question_snapshot_json || "{}",
    created_at: r.created_at,
  };
}

export const examsRepo = {
  /**
   * Batch loads Exams, ExamVersions, and ExamQuestions in a single Google Sheets
   * batchGet call to eliminate N+1 queries in listExamsForActor & getExamDetailForActor.
   */
  async loadAllExamsSnapshot() {
    const data = await getTableStore().getMany([
      "Exams",
      "ExamVersions",
      "ExamQuestions",
    ]);
    return {
      exams: data.Exams.map(parseExam).sort((a, b) =>
        b.created_at.localeCompare(a.created_at)
      ),
      versions: data.ExamVersions.map(parseExamVersion).sort((a, b) =>
        a.exam_code.localeCompare(b.exam_code)
      ),
      questions: data.ExamQuestions.map(parseExamQuestion).sort(
        (a, b) => a.order_index - b.order_index
      ),
    };
  },

  async listExams(): Promise<ExamRecord[]> {
    const rows = await getTableStore().getAll("Exams");
    return rows
      .map(parseExam)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async findExamById(id: string): Promise<ExamRecord | null> {
    const row = await getTableStore().findById("Exams", id);
    return row ? parseExam(row) : null;
  },

  async insertExam(
    record: Omit<ExamRecord, "id"> & { id?: string }
  ): Promise<ExamRecord> {
    const id = record.id ?? createId("exm");
    const row: RowObject = {
      id,
      code: record.code,
      title: record.title,
      class_id: record.class_id,
      subject_id: record.subject_id,
      school_year_id: record.school_year_id,
      term_id: record.term_id,
      blueprint_id: record.blueprint_id,
      template_id: record.template_id,
      exam_type: record.exam_type,
      exam_date: record.exam_date,
      duration_minutes: String(record.duration_minutes),
      total_points: String(record.total_points),
      selection_mode: record.selection_mode,
      avoid_recent_reuse: String(record.avoid_recent_reuse),
      status: record.status,
      current_version_id: record.current_version_id,
      created_at: record.created_at,
      updated_at: record.updated_at,
      created_by: record.created_by,
      updated_by: record.updated_by,
    };
    const saved = await getTableStore().insert("Exams", row);
    return parseExam(saved);
  },

  async updateExam(
    id: string,
    patch: Partial<
      Pick<
        ExamRecord,
        "title" | "status" | "current_version_id" | "template_id" | "updated_by"
      >
    >
  ): Promise<ExamRecord | null> {
    const stringPatch: Partial<RowObject> = { updated_at: nowIso() };
    for (const [k, v] of Object.entries(patch)) {
      if (v !== undefined) stringPatch[k] = String(v);
    }
    const updated = await getTableStore().updateById("Exams", id, stringPatch);
    return updated ? parseExam(updated) : null;
  },

  async listVersionsByExam(examId: string): Promise<ExamVersionRecord[]> {
    const rows = await getTableStore().getAll("ExamVersions");
    return rows
      .map(parseExamVersion)
      .filter((v) => v.exam_id === examId)
      .sort((a, b) => a.exam_code.localeCompare(b.exam_code));
  },

  async findVersionById(id: string): Promise<ExamVersionRecord | null> {
    const row = await getTableStore().findById("ExamVersions", id);
    return row ? parseExamVersion(row) : null;
  },

  async insertVersion(
    record: Omit<ExamVersionRecord, "id"> & { id?: string }
  ): Promise<ExamVersionRecord> {
    const id = record.id ?? createId("exv");
    const row: RowObject = {
      id,
      exam_id: record.exam_id,
      version_number: String(record.version_number),
      exam_code: record.exam_code,
      header_config_json: record.header_config_json,
      blueprint_snapshot_json: record.blueprint_snapshot_json,
      validation_report_json: record.validation_report_json,
      is_locked: String(record.is_locked),
      created_at: record.created_at,
      created_by: record.created_by,
    };
    const saved = await getTableStore().insert("ExamVersions", row);
    return parseExamVersion(saved);
  },

  async updateVersion(
    id: string,
    patch: Partial<
      Pick<
        ExamVersionRecord,
        "header_config_json" | "validation_report_json" | "is_locked"
      >
    >
  ): Promise<ExamVersionRecord | null> {
    const stringPatch: Partial<RowObject> = {};
    for (const [k, v] of Object.entries(patch)) {
      if (v !== undefined) stringPatch[k] = String(v);
    }
    const updated = await getTableStore().updateById(
      "ExamVersions",
      id,
      stringPatch
    );
    return updated ? parseExamVersion(updated) : null;
  },

  async listQuestionsByVersion(
    examVersionId: string
  ): Promise<ExamQuestionRecord[]> {
    const rows = await getTableStore().getAll("ExamQuestions");
    return rows
      .map(parseExamQuestion)
      .filter((q) => q.exam_version_id === examVersionId)
      .sort((a, b) => a.order_index - b.order_index);
  },

  async insertExamQuestions(
    items: Array<Omit<ExamQuestionRecord, "id" | "created_at">>
  ): Promise<ExamQuestionRecord[]> {
    if (items.length === 0) return [];
    const ts = nowIso();
    const rows: RowObject[] = items.map((item) => ({
      id: createId("exq"),
      exam_version_id: item.exam_version_id,
      source_question_id: item.source_question_id,
      source_question_version_id: item.source_question_version_id,
      order_index: String(item.order_index),
      section_title: item.section_title,
      points: String(item.points),
      question_snapshot_json: item.question_snapshot_json,
      created_at: ts,
    }));
    const saved = await getTableStore().insertMany("ExamQuestions", rows);
    return saved.map(parseExamQuestion);
  },

  async replaceExamQuestions(
    examVersionId: string,
    items: Array<Omit<ExamQuestionRecord, "id" | "created_at">>
  ): Promise<ExamQuestionRecord[]> {
    const store = getTableStore();
    const existing = await this.listQuestionsByVersion(examVersionId);
    for (const eq of existing) {
      await store.deleteById("ExamQuestions", eq.id);
    }
    return this.insertExamQuestions(items);
  },
};

export const examExportsRepo = {
  async recordExport(input: {
    exam_id: string;
    exam_version_id: string;
    export_type: string;
    file_format: string;
    template_id: string;
    exported_by: string;
  }): Promise<void> {
    await getTableStore().insert("ExamExports", {
      id: createId("exp"),
      exam_id: input.exam_id,
      exam_version_id: input.exam_version_id,
      export_type: input.export_type,
      file_format: input.file_format,
      template_id: input.template_id,
      file_attachment_id: "",
      exported_by: input.exported_by,
      created_at: nowIso(),
    });
  },
};

