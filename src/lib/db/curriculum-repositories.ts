import { createId, nowIso, toBool, toNumber } from "@/lib/utils";
import type {
  BlueprintStatus,
  ContentGroup,
  DifficultyLevel,
  ExamBlueprintItemRecord,
  ExamBlueprintRecord,
  ExamType,
  LessonRecord,
  QuestionType,
  RecordStatus,
  SchoolYearRecord,
  TermRecord,
  TopicRecord,
} from "@/types/domain";
import { getTableStore } from "./index";
import type { RowObject } from "./store";

function parseSchoolYear(r: RowObject): SchoolYearRecord {
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    start_date: r.start_date,
    end_date: r.end_date,
    is_current: toBool(r.is_current),
    status: (r.status || "ACTIVE") as RecordStatus,
    created_at: r.created_at,
    updated_at: r.updated_at,
    created_by: r.created_by,
  };
}

function parseTerm(r: RowObject): TermRecord {
  return {
    id: r.id,
    school_year_id: r.school_year_id,
    name: r.name,
    start_date: r.start_date,
    end_date: r.end_date,
    teacher_assignments_json: r.teacher_assignments_json || "[]",
    status: (r.status || "ACTIVE") as RecordStatus,
    created_at: r.created_at,
    updated_at: r.updated_at,
    created_by: r.created_by,
  };
}

function parseLesson(r: RowObject): LessonRecord {
  return {
    id: r.id,
    subject_id: r.subject_id,
    class_id: r.class_id,
    school_year_id: r.school_year_id || "",
    chapter_name: r.chapter_name || "",
    lesson_number: toNumber(r.lesson_number, 1),
    title: r.title,
    key_points: r.key_points || "",
    scripture_refs: r.scripture_refs || "",
    characters: r.characters || "",
    events: r.events || "",
    objectives: r.objectives || "",
    references_json: r.references_json || "[]",
    status: (r.status || "ACTIVE") as RecordStatus,
    created_at: r.created_at,
    updated_at: r.updated_at,
    created_by: r.created_by,
    updated_by: r.updated_by,
  };
}

function parseTopic(r: RowObject): TopicRecord {
  return {
    id: r.id,
    subject_id: r.subject_id,
    lesson_id: r.lesson_id || "",
    code: r.code,
    name: r.name,
    description: r.description || "",
    content_group: (r.content_group || "GENERAL") as ContentGroup,
    outline_notes: r.outline_notes || "",
    memorize_points: r.memorize_points || "",
    status: (r.status || "ACTIVE") as RecordStatus,
    created_at: r.created_at,
    updated_at: r.updated_at,
    created_by: r.created_by,
    updated_by: r.updated_by,
  };
}

function parseBlueprint(r: RowObject): ExamBlueprintRecord {
  return {
    id: r.id,
    code: r.code,
    title: r.title,
    class_id: r.class_id,
    subject_id: r.subject_id,
    school_year_id: r.school_year_id || "",
    term_id: r.term_id || "",
    exam_type: (r.exam_type || "CUSTOM") as ExamType,
    total_questions: toNumber(r.total_questions, 0),
    total_points: toNumber(r.total_points, 10),
    duration_minutes: toNumber(r.duration_minutes, 45),
    outline_summary_json: r.outline_summary_json || "{}",
    status: (r.status || "DRAFT") as BlueprintStatus,
    created_at: r.created_at,
    updated_at: r.updated_at,
    created_by: r.created_by,
    updated_by: r.updated_by,
  };
}

function parseBlueprintItem(r: RowObject): ExamBlueprintItemRecord {
  return {
    id: r.id,
    blueprint_id: r.blueprint_id,
    topic_id: r.topic_id,
    lesson_id: r.lesson_id || "",
    difficulty_level: r.difficulty_level as DifficultyLevel,
    question_type: (r.question_type || "ANY") as QuestionType | "ANY",
    question_count: toNumber(r.question_count, 0),
    points_per_question: toNumber(r.points_per_question, 1),
    total_points: toNumber(r.total_points, 0),
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

export const curriculumRepo = {
  async listSchoolYears(): Promise<SchoolYearRecord[]> {
    const rows = await getTableStore().getAll("SchoolYears");
    return rows
      .map(parseSchoolYear)
      .sort((a, b) => b.code.localeCompare(a.code));
  },

  async createSchoolYear(input: {
    code: string;
    name: string;
    start_date: string;
    end_date: string;
    is_current?: boolean;
    created_by: string;
  }): Promise<SchoolYearRecord> {
    const all = await this.listSchoolYears();
    const code = input.code.trim().toUpperCase();
    if (all.some((y) => y.code.toUpperCase() === code)) {
      throw new Error(`Mã năm học '${code}' đã tồn tại.`);
    }
    if (input.is_current) {
      for (const y of all.filter((x) => x.is_current)) {
        await getTableStore().updateById("SchoolYears", y.id, {
          is_current: "false",
          updated_at: nowIso(),
        });
      }
    }
    const ts = nowIso();
    const saved = await getTableStore().insert("SchoolYears", {
      id: createId("syr"),
      code,
      name: input.name.trim(),
      start_date: input.start_date,
      end_date: input.end_date,
      is_current: String(Boolean(input.is_current)),
      status: "ACTIVE",
      created_at: ts,
      updated_at: ts,
      created_by: input.created_by,
    });
    return parseSchoolYear(saved);
  },

  async listTerms(): Promise<TermRecord[]> {
    const rows = await getTableStore().getAll("Terms");
    return rows.map(parseTerm);
  },

  async createTerm(input: {
    school_year_id: string;
    name: string;
    start_date: string;
    end_date: string;
    created_by: string;
  }): Promise<TermRecord> {
    const ts = nowIso();
    const saved = await getTableStore().insert("Terms", {
      id: createId("trm"),
      school_year_id: input.school_year_id,
      name: input.name.trim(),
      start_date: input.start_date,
      end_date: input.end_date,
      teacher_assignments_json: "[]",
      status: "ACTIVE",
      created_at: ts,
      updated_at: ts,
      created_by: input.created_by,
    });
    return parseTerm(saved);
  },

  async listLessons(): Promise<LessonRecord[]> {
    const rows = await getTableStore().getAll("Lessons");
    return rows
      .map(parseLesson)
      .sort((a, b) => a.lesson_number - b.lesson_number);
  },

  async createLesson(input: {
    subject_id: string;
    class_id: string;
    school_year_id?: string;
    chapter_name?: string;
    lesson_number: number;
    title: string;
    key_points?: string;
    scripture_refs?: string;
    characters?: string;
    events?: string;
    objectives?: string;
    references?: string[];
    created_by: string;
  }): Promise<LessonRecord> {
    const ts = nowIso();
    const saved = await getTableStore().insert("Lessons", {
      id: createId("lsn"),
      subject_id: input.subject_id,
      class_id: input.class_id,
      school_year_id: input.school_year_id ?? "",
      chapter_name: input.chapter_name?.trim() ?? "",
      lesson_number: String(input.lesson_number),
      title: input.title.trim(),
      key_points: input.key_points?.trim() ?? "",
      scripture_refs: input.scripture_refs?.trim() ?? "",
      characters: input.characters?.trim() ?? "",
      events: input.events?.trim() ?? "",
      objectives: input.objectives?.trim() ?? "",
      references_json: JSON.stringify(input.references ?? []),
      status: "ACTIVE",
      created_at: ts,
      updated_at: ts,
      created_by: input.created_by,
      updated_by: input.created_by,
    });
    return parseLesson(saved);
  },

  async listTopics(): Promise<TopicRecord[]> {
    const rows = await getTableStore().getAll("Topics");
    return rows.map(parseTopic);
  },

  async createTopic(input: {
    subject_id: string;
    lesson_id?: string;
    code: string;
    name: string;
    description?: string;
    content_group: ContentGroup;
    outline_notes?: string;
    memorize_points?: string;
    created_by: string;
  }): Promise<TopicRecord> {
    const all = await this.listTopics();
    const code = input.code.trim().toUpperCase();
    if (all.some((t) => t.code.toUpperCase() === code)) {
      throw new Error(`Mã chủ đề '${code}' đã tồn tại.`);
    }
    const ts = nowIso();
    const saved = await getTableStore().insert("Topics", {
      id: createId("top"),
      subject_id: input.subject_id,
      lesson_id: input.lesson_id ?? "",
      code,
      name: input.name.trim(),
      description: input.description?.trim() ?? "",
      content_group: input.content_group,
      outline_notes: input.outline_notes?.trim() ?? "",
      memorize_points: input.memorize_points?.trim() ?? "",
      status: "ACTIVE",
      created_at: ts,
      updated_at: ts,
      created_by: input.created_by,
      updated_by: input.created_by,
    });
    return parseTopic(saved);
  },

  async updateSchoolYear(
    id: string,
    input: {
      code: string;
      name: string;
      start_date: string;
      end_date: string;
      is_current?: boolean;
    }
  ): Promise<SchoolYearRecord | null> {
    const all = await this.listSchoolYears();
    const code = input.code.trim().toUpperCase();
    if (all.some((y) => y.id !== id && y.code.toUpperCase() === code)) {
      throw new Error(`Mã năm học '${code}' đã tồn tại.`);
    }
    if (input.is_current) {
      for (const y of all.filter((x) => x.is_current && x.id !== id)) {
        await getTableStore().updateById("SchoolYears", y.id, {
          is_current: "false",
          updated_at: nowIso(),
        });
      }
    }
    const updated = await getTableStore().updateById("SchoolYears", id, {
      code,
      name: input.name.trim(),
      start_date: input.start_date,
      end_date: input.end_date,
      is_current: String(Boolean(input.is_current)),
      updated_at: nowIso(),
    });
    return updated ? parseSchoolYear(updated) : null;
  },

  async deleteSchoolYear(id: string): Promise<boolean> {
    return getTableStore().deleteById("SchoolYears", id);
  },

  async updateTerm(
    id: string,
    input: {
      school_year_id: string;
      name: string;
      start_date: string;
      end_date: string;
    }
  ): Promise<TermRecord | null> {
    const updated = await getTableStore().updateById("Terms", id, {
      school_year_id: input.school_year_id,
      name: input.name.trim(),
      start_date: input.start_date,
      end_date: input.end_date,
      updated_at: nowIso(),
    });
    return updated ? parseTerm(updated) : null;
  },

  async deleteTerm(id: string): Promise<boolean> {
    return getTableStore().deleteById("Terms", id);
  },

  async updateLesson(
    id: string,
    input: {
      subject_id: string;
      class_id: string;
      school_year_id?: string;
      chapter_name?: string;
      lesson_number: number;
      title: string;
      key_points?: string;
      scripture_refs?: string;
      characters?: string;
      events?: string;
      objectives?: string;
      updated_by: string;
    }
  ): Promise<LessonRecord | null> {
    const updated = await getTableStore().updateById("Lessons", id, {
      subject_id: input.subject_id,
      class_id: input.class_id,
      school_year_id: input.school_year_id ?? "",
      chapter_name: input.chapter_name?.trim() ?? "",
      lesson_number: String(input.lesson_number),
      title: input.title.trim(),
      key_points: input.key_points?.trim() ?? "",
      scripture_refs: input.scripture_refs?.trim() ?? "",
      characters: input.characters?.trim() ?? "",
      events: input.events?.trim() ?? "",
      objectives: input.objectives?.trim() ?? "",
      updated_at: nowIso(),
      updated_by: input.updated_by,
    });
    return updated ? parseLesson(updated) : null;
  },

  async deleteLesson(id: string): Promise<boolean> {
    return getTableStore().deleteById("Lessons", id);
  },

  async updateTopic(
    id: string,
    input: {
      subject_id: string;
      lesson_id?: string;
      code: string;
      name: string;
      description?: string;
      content_group: ContentGroup;
      outline_notes?: string;
      memorize_points?: string;
      updated_by: string;
    }
  ): Promise<TopicRecord | null> {
    const all = await this.listTopics();
    const code = input.code.trim().toUpperCase();
    if (all.some((t) => t.id !== id && t.code.toUpperCase() === code)) {
      throw new Error(`Mã chủ đề '${code}' đã tồn tại.`);
    }
    const updated = await getTableStore().updateById("Topics", id, {
      subject_id: input.subject_id,
      lesson_id: input.lesson_id ?? "",
      code,
      name: input.name.trim(),
      description: input.description?.trim() ?? "",
      content_group: input.content_group,
      outline_notes: input.outline_notes?.trim() ?? "",
      memorize_points: input.memorize_points?.trim() ?? "",
      updated_at: nowIso(),
      updated_by: input.updated_by,
    });
    return updated ? parseTopic(updated) : null;
  },

  async deleteTopic(id: string): Promise<boolean> {
    return getTableStore().deleteById("Topics", id);
  },
};

export const blueprintsRepo = {
  async listBlueprints(): Promise<ExamBlueprintRecord[]> {
    const rows = await getTableStore().getAll("ExamBlueprints");
    return rows
      .map(parseBlueprint)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  },

  async findById(id: string): Promise<ExamBlueprintRecord | null> {
    const row = await getTableStore().findById("ExamBlueprints", id);
    return row ? parseBlueprint(row) : null;
  },

  async listItemsByBlueprint(
    blueprintId: string
  ): Promise<ExamBlueprintItemRecord[]> {
    const rows = await getTableStore().getAll("ExamBlueprintItems");
    return rows
      .map(parseBlueprintItem)
      .filter((i) => i.blueprint_id === blueprintId);
  },

  async listAllItems(): Promise<ExamBlueprintItemRecord[]> {
    const rows = await getTableStore().getAll("ExamBlueprintItems");
    return rows.map(parseBlueprintItem);
  },

  async createBlueprint(input: {
    code: string;
    title: string;
    class_id: string;
    subject_id: string;
    school_year_id?: string;
    term_id?: string;
    exam_type: ExamType;
    total_questions: number;
    total_points: number;
    duration_minutes: number;
    outline_summary_json?: string;
    created_by: string;
  }): Promise<ExamBlueprintRecord> {
    const ts = nowIso();
    const saved = await getTableStore().insert("ExamBlueprints", {
      id: createId("blp"),
      code: input.code.trim().toUpperCase(),
      title: input.title.trim(),
      class_id: input.class_id,
      subject_id: input.subject_id,
      school_year_id: input.school_year_id ?? "",
      term_id: input.term_id ?? "",
      exam_type: input.exam_type,
      total_questions: String(input.total_questions),
      total_points: String(input.total_points),
      duration_minutes: String(input.duration_minutes),
      outline_summary_json: input.outline_summary_json ?? "{}",
      status: "DRAFT",
      created_at: ts,
      updated_at: ts,
      created_by: input.created_by,
      updated_by: input.created_by,
    });
    return parseBlueprint(saved);
  },

  async replaceBlueprintItems(
    blueprintId: string,
    items: Array<{
      topic_id: string;
      lesson_id?: string;
      difficulty_level: DifficultyLevel;
      question_type: QuestionType | "ANY";
      question_count: number;
      points_per_question: number;
    }>
  ): Promise<ExamBlueprintItemRecord[]> {
    const store = getTableStore();
    const existing = await this.listItemsByBlueprint(blueprintId);
    for (const item of existing) {
      await store.deleteById("ExamBlueprintItems", item.id);
    }

    const ts = nowIso();
    const rows: RowObject[] = items.map((item) => ({
      id: createId("bli"),
      blueprint_id: blueprintId,
      topic_id: item.topic_id,
      lesson_id: item.lesson_id ?? "",
      difficulty_level: item.difficulty_level,
      question_type: item.question_type,
      question_count: String(item.question_count),
      points_per_question: String(item.points_per_question),
      total_points: String(
        Number((item.question_count * item.points_per_question).toFixed(2))
      ),
      created_at: ts,
      updated_at: ts,
    }));

    const saved = await store.insertMany("ExamBlueprintItems", rows);
    return saved.map(parseBlueprintItem);
  },

  async updateStatus(
    id: string,
    status: BlueprintStatus,
    updatedBy: string
  ): Promise<ExamBlueprintRecord | null> {
    const updated = await getTableStore().updateById("ExamBlueprints", id, {
      status,
      updated_at: nowIso(),
      updated_by: updatedBy,
    });
    return updated ? parseBlueprint(updated) : null;
  },

  async updateBlueprint(
    id: string,
    input: {
      code: string;
      title: string;
      class_id: string;
      subject_id: string;
      school_year_id?: string;
      term_id?: string;
      exam_type: ExamType;
      total_questions: number;
      total_points: number;
      duration_minutes: number;
      outline_summary_json?: string;
      updated_by: string;
    }
  ): Promise<ExamBlueprintRecord | null> {
    const updated = await getTableStore().updateById("ExamBlueprints", id, {
      code: input.code.trim().toUpperCase(),
      title: input.title.trim(),
      class_id: input.class_id,
      subject_id: input.subject_id,
      school_year_id: input.school_year_id ?? "",
      term_id: input.term_id ?? "",
      exam_type: input.exam_type,
      total_questions: String(input.total_questions),
      total_points: String(input.total_points),
      duration_minutes: String(input.duration_minutes),
      outline_summary_json: input.outline_summary_json ?? "{}",
      status: "DRAFT",
      updated_at: nowIso(),
      updated_by: input.updated_by,
    });
    return updated ? parseBlueprint(updated) : null;
  },

  async deleteBlueprint(id: string): Promise<boolean> {
    const store = getTableStore();
    const items = await this.listItemsByBlueprint(id);
    for (const item of items) {
      await store.deleteById("ExamBlueprintItems", item.id);
    }
    return store.deleteById("ExamBlueprints", id);
  },
};

