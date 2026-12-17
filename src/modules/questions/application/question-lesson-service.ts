import { getTableStore } from "@/lib/db";
import { curriculumRepo } from "@/lib/db/curriculum-repositories";
import { questionsRepo } from "@/lib/db/question-repositories";
import { classesRepo } from "@/lib/db/repositories";
import { createId, nowIso } from "@/lib/utils";
import type {
  ClassRecord,
  LessonMigrationStatus,
  LessonRecord,
  QuestionLessonRecord,
  QuestionRecord,
} from "@/types/domain";

/**
 * Generates a deterministic, stable Lesson Code (MaBaiHoc) for Excel templates & imports
 * without altering the existing 18-column Lessons sheet schema.
 * Example: class.code = "CHIEN_CON_1", lesson_number = 1 -> "CHIEN_CON_1_BAI_01".
 */
export function buildLessonCode(
  classCode: string,
  lessonNumber: number,
  fallbackId?: string
): string {
  const cleanClass = String(classCode || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]+/g, "_");
  const num = Number.isFinite(lessonNumber) && lessonNumber > 0
    ? String(Math.trunc(lessonNumber)).padStart(2, "0")
    : "00";
  if (!cleanClass) {
    return fallbackId ? fallbackId.toUpperCase() : `BAI_${num}`;
  }
  return `${cleanClass}_BAI_${num}`;
}

/**
 * Formats a human-friendly lesson label: "Bài 1: Tên bài học"
 */
export function formatLessonLabel(lesson: Pick<LessonRecord, "lesson_number" | "title">): string {
  return `Bài ${lesson.lesson_number}: ${lesson.title}`;
}

export class QuestionLessonValidationError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(message: string, statusCode = 400, code = "INVALID_LESSON_HIERARCHY") {
    super(message);
    this.name = "QuestionLessonValidationError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export async function listAllQuestionLessonLinks(): Promise<QuestionLessonRecord[]> {
  const rows = await getTableStore().getAll("QuestionLessons");
  return rows.map((r) => ({
    id: r.id ?? "",
    question_id: r.question_id ?? "",
    lesson_id: r.lesson_id ?? "",
    class_id: r.class_id ?? "",
    created_at: r.created_at ?? "",
    created_by: r.created_by ?? "",
  }));
}

export async function listQuestionLessonLinksByQuestionId(
  questionId: string
): Promise<QuestionLessonRecord[]> {
  const all = await listAllQuestionLessonLinks();
  return all.filter((l) => l.question_id === questionId);
}

/**
 * Returns the deduplicated list of lesson IDs belonging to a question,
 * merging the many-to-many QuestionLessons table with the legacy Questions.lesson_id column.
 */
export function getQuestionLessonIds(
  question: Pick<QuestionRecord, "id" | "lesson_id">,
  links: readonly QuestionLessonRecord[]
): string[] {
  const set = new Set<string>();
  for (const link of links) {
    if (link.question_id === question.id && link.lesson_id) {
      set.add(link.lesson_id);
    }
  }
  if (question.lesson_id) {
    set.add(question.lesson_id);
  }
  return Array.from(set);
}

/**
 * Builds a Map<questionId, lessonId[]> in O(Q + L) time for fast filtering & rendering.
 */
export function buildQuestionLessonMap(
  questions: readonly Pick<QuestionRecord, "id" | "lesson_id">[],
  links: readonly QuestionLessonRecord[]
): Map<string, string[]> {
  const map = new Map<string, Set<string>>();
  for (const q of questions) {
    const s = new Set<string>();
    if (q.lesson_id) s.add(q.lesson_id);
    map.set(q.id, s);
  }
  for (const link of links) {
    if (!link.question_id || !link.lesson_id) continue;
    let s = map.get(link.question_id);
    if (!s) {
      s = new Set<string>();
      map.set(link.question_id, s);
    }
    s.add(link.lesson_id);
  }
  const result = new Map<string, string[]>();
  for (const [qId, set] of map.entries()) {
    result.set(qId, Array.from(set));
  }
  return result;
}

/**
 * Synchronizes the many-to-many QuestionLessons rows for a given questionId.
 * Removes stale links and inserts missing links without duplicating rows.
 */
export async function syncQuestionLessons(
  questionId: string,
  lessonIds: readonly string[],
  classId: string,
  actorId: string
): Promise<QuestionLessonRecord[]> {
  const store = getTableStore();
  const desired = Array.from(new Set(lessonIds.map((x) => x.trim()).filter(Boolean)));
  const existing = (await listAllQuestionLessonLinks()).filter(
    (l) => l.question_id === questionId
  );

  const desiredSet = new Set(desired);
  const existingByLesson = new Map<string, QuestionLessonRecord>();
  for (const row of existing) {
    if (!desiredSet.has(row.lesson_id) || existingByLesson.has(row.lesson_id)) {
      await store.deleteById("QuestionLessons", row.id);
    } else {
      existingByLesson.set(row.lesson_id, row);
    }
  }

  const now = nowIso();
  const finalLinks: QuestionLessonRecord[] = [];
  for (const lessonId of desired) {
    const found = existingByLesson.get(lessonId);
    if (found) {
      finalLinks.push(found);
      continue;
    }
    const created: QuestionLessonRecord = {
      id: createId("qls"),
      question_id: questionId,
      lesson_id: lessonId,
      class_id: classId,
      created_at: now,
      created_by: actorId,
    };
    await store.insert("QuestionLessons", { ...created });
    finalLinks.push(created);
  }
  return finalLinks;
}

/**
 * Validates the strict hierarchy: Department (ACTIVE) -> Class (ACTIVE, belongs to Department)
 * -> Lessons (non-empty when required, all exist, all ACTIVE, all belong to Class).
 */
export async function assertValidHierarchyAndLessons(params: {
  departmentId?: string;
  classId: string;
  lessonIds: readonly string[];
  requireLessons?: boolean;
}): Promise<{
  department: ClassRecord | null;
  classRecord: ClassRecord;
  lessons: LessonRecord[];
  uniqueLessonIds: string[];
}> {
  const allClasses = await classesRepo.list();
  const classRecord = allClasses.find((c) => c.id === params.classId);
  if (!classRecord) {
    throw new QuestionLessonValidationError(
      "Lớp đã chọn không tồn tại trong hệ thống.",
      400,
      "CLASS_NOT_FOUND"
    );
  }
  if (classRecord.status !== "ACTIVE") {
    throw new QuestionLessonValidationError(
      `Lớp "${classRecord.name}" hiện đang tạm ngưng hoạt động, không thể gắn câu hỏi.`,
      400,
      "CLASS_INACTIVE"
    );
  }

  let department: ClassRecord | null = null;
  if (classRecord.parent_id) {
    department = allClasses.find((c) => c.id === classRecord.parent_id) ?? null;
  }

  if (params.departmentId) {
    const requestedDept = allClasses.find((c) => c.id === params.departmentId);
    if (!requestedDept) {
      throw new QuestionLessonValidationError(
        "Ngành đã chọn không tồn tại trong hệ thống.",
        400,
        "DEPARTMENT_NOT_FOUND"
      );
    }
    if (requestedDept.status !== "ACTIVE") {
      throw new QuestionLessonValidationError(
        `Ngành "${requestedDept.name}" hiện đang tạm ngưng hoạt động.`,
        400,
        "DEPARTMENT_INACTIVE"
      );
    }
    if (classRecord.parent_id && classRecord.parent_id !== requestedDept.id) {
      throw new QuestionLessonValidationError(
        `Lớp "${classRecord.name}" không thuộc Ngành "${requestedDept.name}".`,
        400,
        "CLASS_DEPARTMENT_MISMATCH"
      );
    }
    department = requestedDept;
  }

  const uniqueLessonIds = Array.from(
    new Set(params.lessonIds.map((x) => x.trim()).filter(Boolean))
  );

  if (params.requireLessons && uniqueLessonIds.length === 0) {
    throw new QuestionLessonValidationError(
      "Vui lòng chọn ít nhất một Bài học thuộc lớp đã chọn.",
      400,
      "LESSON_REQUIRED"
    );
  }

  if (uniqueLessonIds.length === 0) {
    return { department, classRecord, lessons: [], uniqueLessonIds: [] };
  }

  const allLessons = await curriculumRepo.listLessons();
  const lessonMap = new Map(allLessons.map((l) => [l.id, l]));
  const resolvedLessons: LessonRecord[] = [];

  for (const lessonId of uniqueLessonIds) {
    const lesson = lessonMap.get(lessonId);
    if (!lesson) {
      throw new QuestionLessonValidationError(
        "Một bài học được chọn không tồn tại trong hệ thống.",
        400,
        "LESSON_NOT_FOUND"
      );
    }
    if (lesson.status !== "ACTIVE") {
      throw new QuestionLessonValidationError(
        `Bài học "${formatLessonLabel(lesson)}" đã tạm ngưng hoạt động, không thể sử dụng.`,
        400,
        "LESSON_INACTIVE"
      );
    }
    if (lesson.class_id !== classRecord.id) {
      throw new QuestionLessonValidationError(
        `Bài học "${formatLessonLabel(lesson)}" không thuộc lớp "${classRecord.name}".`,
        400,
        "LESSON_CLASS_MISMATCH"
      );
    }
    resolvedLessons.push(lesson);
  }

  return {
    department,
    classRecord,
    lessons: resolvedLessons,
    uniqueLessonIds,
  };
}

export interface LegacyQuestionAuditItem {
  question_id: string;
  question_code: string;
  class_id: string;
  class_name: string;
  lesson_ids: string[];
  migration_status: LessonMigrationStatus;
  reason: string;
}

export interface LegacyQuestionsAuditSummary {
  totalQuestions: number;
  okCount: number;
  needsLessonAssignmentCount: number;
  needsDataReviewCount: number;
  items: LegacyQuestionAuditItem[];
}

/**
 * Non-destructively audits all existing questions in the database and classifies them:
 * - OK: valid class & >= 1 valid ACTIVE lesson belonging to that class
 * - NEEDS_LESSON_ASSIGNMENT: valid class, but no lesson linked yet
 * - NEEDS_DATA_REVIEW: missing/invalid class or lesson points to another class/missing lesson
 *
 * NEVER modifies or deletes legacy questions.
 */
export async function auditLegacyQuestionsMigration(): Promise<LegacyQuestionsAuditSummary> {
  const [questions, classes, lessons, links] = await Promise.all([
    questionsRepo.listQuestions(),
    classesRepo.list(),
    curriculumRepo.listLessons(),
    listAllQuestionLessonLinks(),
  ]);

  const classMap = new Map(classes.map((c) => [c.id, c]));
  const lessonMap = new Map(lessons.map((l) => [l.id, l]));
  const linkMap = buildQuestionLessonMap(questions, links);

  const items: LegacyQuestionAuditItem[] = [];
  let okCount = 0;
  let needsLessonAssignmentCount = 0;
  let needsDataReviewCount = 0;

  for (const q of questions) {
    const cls = classMap.get(q.class_id);
    const qLessonIds = linkMap.get(q.id) ?? [];

    if (!cls) {
      needsDataReviewCount++;
      items.push({
        question_id: q.id,
        question_code: q.code,
        class_id: q.class_id,
        class_name: "(Không xác định)",
        lesson_ids: qLessonIds,
        migration_status: "NEEDS_DATA_REVIEW",
        reason: "Câu hỏi chưa liên kết tới một Lớp hợp lệ.",
      });
      continue;
    }

    if (qLessonIds.length === 0) {
      needsLessonAssignmentCount++;
      items.push({
        question_id: q.id,
        question_code: q.code,
        class_id: q.class_id,
        class_name: cls.name,
        lesson_ids: [],
        migration_status: "NEEDS_LESSON_ASSIGNMENT",
        reason: "Câu hỏi cũ chưa được gắn Bài học; sẽ không được chọn khi tạo đề theo Bài học cho tới khi cập nhật.",
      });
      continue;
    }

    const invalidLessons = qLessonIds.filter((lid) => {
      const l = lessonMap.get(lid);
      return !l || l.class_id !== q.class_id;
    });

    if (invalidLessons.length > 0) {
      needsDataReviewCount++;
      items.push({
        question_id: q.id,
        question_code: q.code,
        class_id: q.class_id,
        class_name: cls.name,
        lesson_ids: qLessonIds,
        migration_status: "NEEDS_DATA_REVIEW",
        reason: "Câu hỏi có liên kết Bài học không tồn tại hoặc không thuộc cùng Lớp.",
      });
      continue;
    }

    okCount++;
    items.push({
      question_id: q.id,
      question_code: q.code,
      class_id: q.class_id,
      class_name: cls.name,
      lesson_ids: qLessonIds,
      migration_status: "OK",
      reason: "Hợp lệ",
    });
  }

  return {
    totalQuestions: questions.length,
    okCount,
    needsLessonAssignmentCount,
    needsDataReviewCount,
    items,
  };
}

/**
 * Validates that topicId (when provided or required) exists, is ACTIVE,
 * and belongs strictly to the selected subjectId (Giáo lý vs Kinh Thánh).
 * Prevents cross-subject mismatches (e.g. Giáo lý question with Kinh Thánh topic).
 */
export async function assertValidTopicForSubject(params: {
  topicId?: string;
  subjectId: string;
  requireTopic?: boolean;
}) {
  const cleanTopicId = (params.topicId ?? "").trim();
  if (!cleanTopicId) {
    if (params.requireTopic) {
      throw new QuestionLessonValidationError(
        "Vui lòng chọn Chủ đề thuộc Môn học đã chọn.",
        400,
        "TOPIC_REQUIRED"
      );
    }
    return null;
  }

  const topics = await curriculumRepo.listTopics();
  const topic = topics.find((t) => t.id === cleanTopicId);
  if (!topic) {
    throw new QuestionLessonValidationError(
      "Chủ đề đã chọn không tồn tại trong hệ thống.",
      400,
      "TOPIC_NOT_FOUND"
    );
  }
  if (topic.status !== "ACTIVE") {
    throw new QuestionLessonValidationError(
      `Chủ đề "${topic.name}" đã tạm ngưng hoạt động.`,
      400,
      "TOPIC_INACTIVE"
    );
  }
  if (topic.subject_id !== params.subjectId) {
    throw new QuestionLessonValidationError(
      `Chủ đề "${topic.name}" không thuộc Môn học đã chọn. Không thể gắn chéo chủ đề giữa Giáo lý và Kinh Thánh.`,
      400,
      "TOPIC_SUBJECT_MISMATCH"
    );
  }
  return topic;
}

export interface LegacySubjectTopicAuditSummary {
  totalQuestions: number;
  validFixedSubjectCount: number;
  legacySubjectNeedsReviewCount: number;
  missingOrMismatchedTopicCount: number;
  legacySubjectsFound: Array<{ id: string; code: string; name: string }>;
  items: Array<{
    question_id: string;
    question_code: string;
    subject_id: string;
    topic_id: string;
    status: "OK" | "NEEDS_DATA_REVIEW";
    reason: string;
  }>;
}

/**
 * Non-destructive migration audit for Subjects & Topics on legacy data.
 * NEVER modifies or deletes existing rows; classifies unclear legacy data for manual review.
 */
export async function auditLegacySubjectsAndTopicsMigration(): Promise<LegacySubjectTopicAuditSummary> {
  const [questions, topics, subjectsRows] = await Promise.all([
    questionsRepo.listQuestions(),
    curriculumRepo.listTopics(),
    getTableStore().getAll("Subjects"),
  ]);

  const fixedIds = new Set(["sub_giao_ly", "sub_kinh_thanh"]);
  const topicMap = new Map(topics.map((t) => [t.id, t]));
  const legacySubjectsFound = subjectsRows
    .filter(
      (s) =>
        !fixedIds.has(s.id ?? "") &&
        (s.code ?? "").toUpperCase() !== "GIAO_LY" &&
        (s.code ?? "").toUpperCase() !== "KINH_THANH"
    )
    .map((s) => ({
      id: s.id ?? "",
      code: s.code ?? "",
      name: s.name ?? "",
    }));

  let validFixedSubjectCount = 0;
  let legacySubjectNeedsReviewCount = 0;
  let missingOrMismatchedTopicCount = 0;
  const items: LegacySubjectTopicAuditSummary["items"] = [];

  for (const q of questions) {
    const isFixedSub = fixedIds.has(q.subject_id);
    const topic = q.topic_id ? topicMap.get(q.topic_id) : undefined;
    const topicOk = Boolean(topic && topic.subject_id === q.subject_id);

    if (isFixedSub) {
      validFixedSubjectCount++;
    } else {
      legacySubjectNeedsReviewCount++;
    }
    if (!topicOk) {
      missingOrMismatchedTopicCount++;
    }

    const ok = isFixedSub && topicOk;
    items.push({
      question_id: q.id,
      question_code: q.code,
      subject_id: q.subject_id,
      topic_id: q.topic_id,
      status: ok ? "OK" : "NEEDS_DATA_REVIEW",
      reason: ok
        ? "Hợp lệ"
        : !isFixedSub
          ? "Câu hỏi cũ đang thuộc môn học ngoài danh mục cố định (Giáo lý / Kinh Thánh), cần rà soát."
          : "Câu hỏi chưa có Chủ đề hợp lệ khớp với Môn học đã chọn, cần rà soát.",
    });
  }

  return {
    totalQuestions: questions.length,
    validFixedSubjectCount,
    legacySubjectNeedsReviewCount,
    missingOrMismatchedTopicCount,
    legacySubjectsFound,
    items,
  };
}

