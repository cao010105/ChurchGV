import { z } from "zod";
import { getTableStore } from "@/lib/db";
import type { RowObject } from "@/lib/db/store";
import { questionsRepo } from "@/lib/db/question-repositories";
import { classesRepo, subjectsRepo } from "@/lib/db/repositories";
import { assertPermission } from "@/lib/rbac/authorization";
import { logAudit } from "@/lib/audit/logger";
import { createId, nowIso, safeJsonParse } from "@/lib/utils";
import { getQuestionCategoryGroup } from "@/lib/question-groups";
import { ExamSnapshotFactory } from "@/modules/exams/domain/snapshot-factory";
import { departmentClassService } from "@/modules/classes/application/department-class-service";
import {
  assertValidHierarchyAndLessons,
  buildQuestionLessonMap,
  formatLessonLabel,
  listAllQuestionLessonLinks,
} from "@/modules/questions/application/question-lesson-service";
import { BusinessRuleError, NotFoundError } from "@/shared/domain/errors";
import type {
  ActorContext,
  QuestionOptionRecord,
  QuestionType,
} from "@/types/domain";

const OUTLINE_MARKER = "STUDY_OUTLINE";

export const createOutlineSchema = z.object({
  title: z.string().min(3, "Tên đề cương tối thiểu 3 ký tự").max(200),
  department_id: z.string().min(1, "Vui lòng chọn Ngành"),
  class_id: z.string().min(1, "Vui lòng chọn Lớp học"),
  subject_id: z.string().min(1, "Vui lòng chọn Môn học"),
  lesson_ids: z
    .array(z.string())
    .min(1, "Vui lòng chọn ít nhất 1 bài học cho đề cương"),
  mcq_count: z.coerce.number().int().min(0).max(200).default(20),
  essay_count: z.coerce.number().int().min(0).max(100).default(6),
  prayer_count: z.coerce.number().int().min(0).max(50).default(3),
});

interface StoredOutlinePayload {
  department_id: string;
  class_id: string;
  subject_id: string;
  lesson_ids: string[];
  lesson_labels: string[];
  mcq_count: number;
  essay_count: number;
  prayer_count: number;
  question_ids: string[];
}

export interface StudyOutlineRecord extends StoredOutlinePayload {
  id: string;
  title: string;
  class_name: string;
  subject_name: string;
  status: string;
  created_at: string;
  updated_at: string;
  created_by: string;
}

export interface OutlineQuestionItem {
  id: string;
  code: string;
  question_type: QuestionType;
  stem_html: string;
  scripture_citation: string;
  options: Array<{ option_key: string; content_html: string; is_correct: boolean }>;
  answer_key_text: string;
  explanation_html: string;
}

export interface StudyOutlineWithQuestions extends StudyOutlineRecord {
  questions: OutlineQuestionItem[];
}

function parseOutlineRow(
  row: RowObject,
  classMap: ReadonlyMap<string, string>,
  subjectMap: ReadonlyMap<string, string>
): StudyOutlineRecord | null {
  if (row.paper_size !== OUTLINE_MARKER) return null;
  const payload = safeJsonParse<StoredOutlinePayload>(row.header_html, {
    department_id: "",
    class_id: "",
    subject_id: "",
    lesson_ids: [],
    lesson_labels: [],
    mcq_count: 0,
    essay_count: 0,
    prayer_count: 0,
    question_ids: [],
  });
  return {
    id: row.id,
    title: row.name,
    ...payload,
    class_name: classMap.get(payload.class_id) ?? payload.class_id,
    subject_name: subjectMap.get(payload.subject_id) ?? payload.subject_id,
    status: row.status || "ACTIVE",
    created_at: row.created_at,
    updated_at: row.updated_at,
    created_by: row.updated_by || "",
  };
}

export async function listStudyOutlines(
  actor: ActorContext | null
): Promise<StudyOutlineRecord[]> {
  assertPermission(actor, "blueprints", "VIEW");
  const [rows, classes, subjects] = await Promise.all([
    getTableStore().getAll("ExamTemplates"),
    classesRepo.list(),
    subjectsRepo.list(),
  ]);
  const classMap = new Map(classes.map((c) => [c.id, c.name]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));

  return rows
    .map((r) => parseOutlineRow(r, classMap, subjectMap))
    .filter((x): x is StudyOutlineRecord => x !== null && x.status === "ACTIVE")
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function getStudyOutlineWithQuestions(
  actor: ActorContext | null,
  outlineId: string
): Promise<StudyOutlineWithQuestions> {
  assertPermission(actor, "blueprints", "VIEW");
  const [row, classes, subjects, bank] = await Promise.all([
    getTableStore().findById("ExamTemplates", outlineId),
    classesRepo.list(),
    subjectsRepo.list(),
    questionsRepo.loadBankSnapshot(),
  ]);

  if (!row || row.paper_size !== OUTLINE_MARKER) {
    throw new NotFoundError("Không tìm thấy Đề cương Ôn tập.");
  }

  const classMap = new Map(classes.map((c) => [c.id, c.name]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));
  const outline = parseOutlineRow(row, classMap, subjectMap);
  if (!outline) throw new NotFoundError("Không tìm thấy Đề cương Ôn tập.");

  const questionMap = new Map(bank.questions.map((q) => [q.id, q]));
  const versionMap = new Map(bank.versions.map((v) => [v.id, v]));
  const optionsByVersion = new Map<string, QuestionOptionRecord[]>();
  for (const opt of bank.options) {
    const arr = optionsByVersion.get(opt.question_version_id) ?? [];
    arr.push(opt);
    optionsByVersion.set(opt.question_version_id, arr);
  }

  const questions: OutlineQuestionItem[] = [];
  for (const qId of outline.question_ids) {
    const q = questionMap.get(qId);
    if (!q) continue;
    const verId = q.approved_version_id || q.current_version_id;
    const ver = versionMap.get(verId);
    if (!ver) continue;
    const opts = (optionsByVersion.get(ver.id) ?? [])
      .slice()
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((o) => ({
        option_key: o.option_key,
        content_html: o.content_html,
        is_correct: o.is_correct,
      }));
    const answerKey = safeJsonParse<{ text?: string }>(ver.answer_key_json, {});
    questions.push({
      id: q.id,
      code: q.code,
      question_type: q.question_type,
      stem_html: ver.stem_html,
      scripture_citation: ver.scripture_citation,
      options: opts,
      answer_key_text: answerKey.text ?? "",
      explanation_html: ver.explanation_html,
    });
  }

  return { ...outline, questions };
}

export async function createRandomStudyOutline(
  actor: ActorContext | null,
  rawInput: unknown
): Promise<StudyOutlineWithQuestions> {
  const active = assertPermission(actor, "blueprints", "CREATE");
  const input = createOutlineSchema.parse(rawInput);

  if (input.mcq_count + input.essay_count + input.prayer_count <= 0) {
    throw new BusinessRuleError(
      "Tổng số câu trong đề cương phải lớn hơn 0.",
      "EMPTY_OUTLINE_COUNTS"
    );
  }

  await departmentClassService.assertValidDepartmentClass(active, {
    departmentId: input.department_id,
    classId: input.class_id,
  });

  const cleanLessonIds = Array.from(
    new Set(input.lesson_ids.map((x) => x.trim()).filter(Boolean))
  );
  const { lessons } = await assertValidHierarchyAndLessons({
    departmentId: input.department_id,
    classId: input.class_id,
    lessonIds: cleanLessonIds,
    requireLessons: true,
  });

  const [bank, links] = await Promise.all([
    questionsRepo.loadBankSnapshot(),
    listAllQuestionLessonLinks(),
  ]);

  const questionLessonMap = buildQuestionLessonMap(bank.questions, links);
  const selectedLessonSet = new Set(lessons.map((l) => l.id));

  const eligible = bank.questions.filter((q) => {
    if (q.status !== "APPROVED") return false;
    if (q.class_id !== input.class_id) return false;
    if (q.subject_id !== input.subject_id) return false;
    const qLessons = questionLessonMap.get(q.id) ?? [];
    return qLessons.some((lid) => selectedLessonSet.has(lid));
  });

  const mcqPool = eligible.filter(
    (q) => getQuestionCategoryGroup(q.question_type) === "MCQ"
  );
  const essayPool = eligible.filter(
    (q) => getQuestionCategoryGroup(q.question_type) === "ESSAY"
  );
  const prayerPool = eligible.filter(
    (q) => getQuestionCategoryGroup(q.question_type) === "PRAYER"
  );

  const errors: string[] = [];
  if (mcqPool.length < input.mcq_count) {
    errors.push(
      `Trắc nghiệm: cần ${input.mcq_count} câu, hiện chỉ có ${mcqPool.length} câu đã duyệt trong các bài học đã chọn.`
    );
  }
  if (essayPool.length < input.essay_count) {
    errors.push(
      `Tự luận: cần ${input.essay_count} câu, hiện chỉ có ${essayPool.length} câu đã duyệt trong các bài học đã chọn.`
    );
  }
  if (prayerPool.length < input.prayer_count) {
    errors.push(
      `Câu Kinh: cần ${input.prayer_count} câu, hiện chỉ có ${prayerPool.length} câu đã duyệt trong các bài học đã chọn.`
    );
  }

  if (errors.length > 0) {
    throw new BusinessRuleError(
      `Không đủ câu hỏi đã phê duyệt để tạo Đề cương:\n${errors.join("\n")}`,
      "INSUFFICIENT_OUTLINE_QUESTIONS"
    );
  }

  const pickedMcq = ExamSnapshotFactory.shuffle(mcqPool).slice(0, input.mcq_count);
  const pickedEssay = ExamSnapshotFactory.shuffle(essayPool).slice(
    0,
    input.essay_count
  );
  const pickedPrayer = ExamSnapshotFactory.shuffle(prayerPool).slice(
    0,
    input.prayer_count
  );

  const questionIds = [...pickedMcq, ...pickedEssay, ...pickedPrayer].map(
    (q) => q.id
  );

  const payload: StoredOutlinePayload = {
    department_id: input.department_id,
    class_id: input.class_id,
    subject_id: input.subject_id,
    lesson_ids: lessons.map((l) => l.id),
    lesson_labels: lessons.map((l) => formatLessonLabel(l)),
    mcq_count: input.mcq_count,
    essay_count: input.essay_count,
    prayer_count: input.prayer_count,
    question_ids: questionIds,
  };

  const ts = nowIso();
  const id = createId("out");
  await getTableStore().insert("ExamTemplates", {
    id,
    name: input.title.trim(),
    paper_size: OUTLINE_MARKER,
    margins_json: "{}",
    font_family: "Times New Roman",
    font_size_pt: "13",
    line_spacing: "1.35",
    paragraph_spacing: "6",
    header_html: JSON.stringify(payload),
    footer_html: "",
    logo_attachment_id: "",
    numbering_style: "OUTLINE",
    answer_layout: "BELOW",
    is_default: "false",
    status: "ACTIVE",
    created_at: ts,
    updated_at: ts,
    updated_by: active.user.id,
  });

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "OUTLINE_CREATE",
    entityType: "StudyOutline",
    entityId: id,
    changes: {
      title: input.title,
      class_id: input.class_id,
      mcq_count: input.mcq_count,
      essay_count: input.essay_count,
      prayer_count: input.prayer_count,
    },
  });

  return getStudyOutlineWithQuestions(active, id);
}

export async function deleteStudyOutline(
  actor: ActorContext | null,
  outlineId: string
): Promise<void> {
  const active = assertPermission(actor, "blueprints", "DELETE");
  const existing = await getTableStore().findById("ExamTemplates", outlineId);
  if (!existing || existing.paper_size !== OUTLINE_MARKER) {
    throw new NotFoundError("Không tìm thấy Đề cương Ôn tập.");
  }
  await getTableStore().deleteById("ExamTemplates", outlineId);
  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "OUTLINE_DELETE",
    entityType: "StudyOutline",
    entityId: outlineId,
    changes: { name: existing.name },
  });
}

