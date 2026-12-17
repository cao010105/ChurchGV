import { logAudit } from "@/lib/audit/logger";
import { curriculumRepo } from "@/lib/db/curriculum-repositories";
import { classesRepo, subjectsRepo, usersRepo } from "@/lib/db/repositories";
import {
  approvalsRepo,
  computeQuestionHash,
  questionsRepo,
} from "@/lib/db/question-repositories";
import {
  assertPermission,
  assertScopeAccess,
  AuthorizationError,
  canAccessScope,
} from "@/lib/rbac/authorization";
import { createId, nowIso } from "@/lib/utils";
import { createQuestionSchema } from "@/lib/validators/phase2";
import { resolveFixedSubject } from "@/lib/constants/subjects";
import { departmentClassService } from "@/modules/classes/application/department-class-service";
import {
  assertValidHierarchyAndLessons,
  assertValidTopicForSubject,
  buildQuestionLessonMap,
  formatLessonLabel,
  getQuestionLessonIds,
  listAllQuestionLessonLinks,
  listQuestionLessonLinksByQuestionId,
  syncQuestionLessons,
} from "@/modules/questions/application/question-lesson-service";
import type {
  ActorContext,
  DifficultyLevel,
  QuestionApprovalRecord,
  QuestionOptionRecord,
  QuestionRecord,
  QuestionStatus,
  QuestionType,
  QuestionVersionRecord,
} from "@/types/domain";
import { submitQuestionForApproval } from "./approval-service";

export interface QuestionListItem extends QuestionRecord {
  current_version: QuestionVersionRecord | null;
  approved_version: QuestionVersionRecord | null;
  options: QuestionOptionRecord[];
  department_id: string;
  department_name: string;
  class_name: string;
  subject_name: string;
  lesson_ids: string[];
  lesson_names: string[];
  topic_name: string;
  creator_name: string;
  latest_approver_name: string;
  has_pending_revision: boolean;
}

export interface QuestionDetail extends QuestionListItem {
  versions: QuestionVersionRecord[];
  approvals: QuestionApprovalRecord[];
}

export interface QuestionFilterParams {
  search?: string;
  department_id?: string;
  class_id?: string;
  subject_id?: string;
  lesson_id?: string;
  lesson_ids?: string[];
  topic_id?: string;
  difficulty_level?: DifficultyLevel | "";
  question_type?: QuestionType | "";
  status?: QuestionStatus | "";
  created_by_me?: boolean;
  page?: number;
  page_size?: number;
}

function generateQuestionCode(classCode: string, existingCount: number): string {
  const num = String(existingCount + 1).padStart(4, "0");
  return `NHCH-${classCode.toUpperCase()}-${num}`;
}

export async function listQuestionsForActor(
  actor: ActorContext | null,
  filters: QuestionFilterParams = {}
): Promise<{ items: QuestionListItem[]; total: number; page: number; pageSize: number }> {
  const active = assertPermission(actor, "questions", "VIEW");

  const [bank, classes, subjects, users, topics, lessons, questionLessonLinks] = await Promise.all([
    questionsRepo.loadBankSnapshot(),
    classesRepo.list(),
    subjectsRepo.list(),
    usersRepo.list(),
    curriculumRepo.listTopics(),
    curriculumRepo.listLessons(),
    listAllQuestionLessonLinks(),
  ]);

  const classMap = new Map(classes.map((c) => [c.id, c]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const topicMap = new Map(topics.map((t) => [t.id, t]));
  const lessonMap = new Map(lessons.map((l) => [l.id, l]));
  const userMap = new Map(users.map((u) => [u.id, u]));
  const versionMap = new Map(bank.versions.map((v) => [v.id, v]));
  const questionLessonMap = buildQuestionLessonMap(bank.questions, questionLessonLinks);

  const optionsByVersion = new Map<string, QuestionOptionRecord[]>();
  for (const opt of bank.options) {
    const arr = optionsByVersion.get(opt.question_version_id) ?? [];
    arr.push(opt);
    optionsByVersion.set(opt.question_version_id, arr);
  }

  const latestApproverByQuestion = new Map<string, string>();
  const sortedApprovals = [...bank.approvals].sort((a, b) =>
    b.created_at.localeCompare(a.created_at)
  );
  for (const apr of sortedApprovals) {
    if (!latestApproverByQuestion.has(apr.question_id)) {
      latestApproverByQuestion.set(
        apr.question_id,
        userMap.get(apr.reviewer_id)?.full_name ?? apr.reviewer_id
      );
    }
  }

  let filtered = bank.questions.filter((q) => {
    // Scope check
    if (
      !active.roles.includes("SUPER_ADMIN") &&
      !active.scopes.some((s) => s.scope_type === "ALL")
    ) {
      const cls = classMap.get(q.class_id);
      const inScope =
        canAccessScope(active, {
          classId: q.class_id,
          subjectId: q.subject_id,
          contentGroup: q.content_group,
        }) ||
        (cls?.parent_id
          ? canAccessScope(active, { classId: cls.parent_id })
          : false);
      if (!inScope && q.created_by !== active.user.id) return false;
    }

    if (filters.created_by_me && q.created_by !== active.user.id) return false;
    if (filters.department_id) {
      const cls = classMap.get(q.class_id);
      const belongsToDept =
        q.class_id === filters.department_id ||
        cls?.parent_id === filters.department_id;
      if (!belongsToDept) return false;
    }
    if (filters.class_id && q.class_id !== filters.class_id) return false;
    if (filters.subject_id && q.subject_id !== filters.subject_id) return false;
    const qLessonIds = questionLessonMap.get(q.id) ?? [];
    if (filters.lesson_ids && filters.lesson_ids.length > 0) {
      const wanted = new Set(filters.lesson_ids);
      if (!qLessonIds.some((lid) => wanted.has(lid))) return false;
    } else if (filters.lesson_id) {
      if (!qLessonIds.includes(filters.lesson_id)) return false;
    }
    if (filters.topic_id && q.topic_id !== filters.topic_id) return false;
    if (filters.difficulty_level && q.difficulty_level !== filters.difficulty_level)
      return false;
    if (filters.question_type && q.question_type !== filters.question_type)
      return false;
    if (filters.status && q.status !== filters.status) return false;

    if (filters.search) {
      const needle = filters.search.toLowerCase().trim();
      const ver = versionMap.get(q.current_version_id);
      const hay = `${q.code} ${ver?.stem_html ?? ""} ${ver?.source_reference ?? ""}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }

    return true;
  });

  filtered.sort((a, b) => b.updated_at.localeCompare(a.updated_at));

  const total = filtered.length;
  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, filters.page_size ?? 20));
  const slice = filtered.slice((page - 1) * pageSize, page * pageSize);

  const items: QuestionListItem[] = slice.map((q) => {
    const currentVer = versionMap.get(q.current_version_id) ?? null;
    const approvedVer = q.approved_version_id
      ? (versionMap.get(q.approved_version_id) ?? null)
      : null;
    const opts = (optionsByVersion.get(q.current_version_id) ?? []).sort(
      (a, b) => a.sort_order - b.sort_order
    );
    const cls = classMap.get(q.class_id);
    const dept = cls?.parent_id ? classMap.get(cls.parent_id) : undefined;
    const qLessonIds = questionLessonMap.get(q.id) ?? [];
    const qLessonNames = qLessonIds
      .map((lid) => {
        const l = lessonMap.get(lid);
        return l ? formatLessonLabel(l) : "";
      })
      .filter(Boolean);
    return {
      ...q,
      current_version: currentVer,
      approved_version: approvedVer,
      options: opts,
      department_id: dept?.id ?? cls?.parent_id ?? "",
      department_name: dept?.name ?? "",
      class_name: cls?.name ?? q.class_id,
      subject_name:
        subjectMap.get(q.subject_id)?.name ??
        resolveFixedSubject(q.subject_id)?.name ??
        q.subject_id,
      lesson_ids: qLessonIds,
      lesson_names: qLessonNames,
      topic_name: q.topic_id ? (topicMap.get(q.topic_id)?.name ?? q.topic_id) : "",
      creator_name: userMap.get(q.created_by)?.full_name ?? q.created_by,
      latest_approver_name: latestApproverByQuestion.get(q.id) ?? "",
      has_pending_revision:
        Boolean(q.approved_version_id) &&
        q.current_version_id !== q.approved_version_id &&
        currentVer?.version_status === "PENDING",
    };
  });

  return { items, total, page, pageSize };
}

export async function getQuestionDetailForActor(
  actor: ActorContext | null,
  questionId: string
): Promise<QuestionDetail> {
  const active = assertPermission(actor, "questions", "VIEW");
  const q = await questionsRepo.findQuestionById(questionId);
  if (!q) {
    throw new AuthorizationError("Không tìm thấy câu hỏi.", 404, "NOT_FOUND");
  }

  const [versions, approvals, allClasses, sub, creator, topics, lessons, links] = await Promise.all([
    questionsRepo.listVersionsByQuestion(questionId),
    approvalsRepo.listApprovalsByQuestion(questionId),
    classesRepo.list(),
    subjectsRepo.findById(q.subject_id),
    usersRepo.findById(q.created_by),
    curriculumRepo.listTopics(),
    curriculumRepo.listLessons(),
    listQuestionLessonLinksByQuestionId(questionId),
  ]);

  const cls = allClasses.find((c) => c.id === q.class_id) ?? null;
  const dept = cls?.parent_id
    ? (allClasses.find((c) => c.id === cls.parent_id) ?? null)
    : null;
  const lessonMap = new Map(lessons.map((l) => [l.id, l]));
  const qLessonIds = getQuestionLessonIds(q, links);
  const qLessonNames = qLessonIds
    .map((lid) => {
      const l = lessonMap.get(lid);
      return l ? formatLessonLabel(l) : "";
    })
    .filter(Boolean);

  const currentVer = versions.find((v) => v.id === q.current_version_id) ?? versions[0] ?? null;
  const approvedVer = q.approved_version_id
    ? (versions.find((v) => v.id === q.approved_version_id) ?? null)
    : null;
  const options = currentVer
    ? await questionsRepo.listOptionsByVersion(currentVer.id)
    : [];

  return {
    ...q,
    current_version: currentVer,
    approved_version: approvedVer,
    options,
    versions,
    approvals,
    department_id: dept?.id ?? cls?.parent_id ?? "",
    department_name: dept?.name ?? "",
    class_name: cls?.name ?? q.class_id,
    subject_name: sub?.name ?? q.subject_id,
    lesson_ids: qLessonIds,
    lesson_names: qLessonNames,
    topic_name: q.topic_id
      ? (topics.find((t) => t.id === q.topic_id)?.name ?? q.topic_id)
      : "",
    creator_name: creator?.full_name ?? q.created_by,
    latest_approver_name: "",
    has_pending_revision:
      Boolean(q.approved_version_id) &&
      q.current_version_id !== q.approved_version_id &&
      currentVer?.version_status === "PENDING",
  };
}

/**
 * Creates a proposed question. Always starts in DRAFT (or PENDING if submit_immediately=true).
 * NEVER enters the official APPROVED bank directly.
 */
export async function createQuestion(
  actor: ActorContext | null,
  rawInput: unknown,
  options?: { batchImportId?: string }
): Promise<QuestionRecord> {
  const active = assertPermission(actor, "questions", "CREATE");
  const input = createQuestionSchema.parse(rawInput);

  await departmentClassService.assertValidDepartmentClass(active, {
    departmentId: input.department_id,
    classId: input.class_id,
  });

  const mergedLessonIds = Array.from(
    new Set([
      ...(input.lesson_ids ?? []).map((x) => x.trim()).filter(Boolean),
      ...(input.lesson_id?.trim() ? [input.lesson_id.trim()] : []),
    ])
  );
  const hierarchyCheck = await assertValidHierarchyAndLessons({
    departmentId: input.department_id || undefined,
    classId: input.class_id,
    lessonIds: mergedLessonIds,
    requireLessons: input.require_lessons,
  });

  await assertValidTopicForSubject({
    topicId: input.topic_id,
    subjectId: input.subject_id,
    requireTopic: input.require_topic,
  });

  const [cls, sub, existingAll] = await Promise.all([
    classesRepo.findById(input.class_id),
    subjectsRepo.findById(input.subject_id),
    questionsRepo.listQuestions(),
  ]);
  if (!cls) throw new AuthorizationError("Ngành/Lớp không tồn tại.", 400, "INVALID_CLASS");
  if (!sub) throw new AuthorizationError("Môn học không tồn tại.", 400, "INVALID_SUBJECT");

  if (!active.roles.includes("SUPER_ADMIN") && !active.scopes.some((s) => s.scope_type === "ALL")) {
    const allowed =
      canAccessScope(active, {
        classId: cls.id,
        subjectId: sub.id,
        contentGroup: sub.content_group,
      }) || (cls.parent_id ? canAccessScope(active, { classId: cls.parent_id }) : false);
    if (!allowed) {
      assertScopeAccess(active, { classId: cls.id, subjectId: sub.id });
    }
  }

  const ts = nowIso();
  const questionId = createId("qst");
  const versionId = createId("qvr");
  const contentHash = computeQuestionHash(input.stem_html, sub.id, cls.id);

  await questionsRepo.insertVersion({
    id: versionId,
    question_id: questionId,
    version_number: 1,
    stem_html: input.stem_html.trim(),
    passage_text: input.passage_text.trim(),
    scripture_citation: input.scripture_citation.trim(),
    answer_key_json: JSON.stringify({ text: input.answer_key_text.trim() }),
    explanation_html: input.explanation_html.trim(),
    rubric_json: JSON.stringify({ text: input.rubric_text.trim() }),
    suggested_points: input.suggested_points,
    source_reference: input.source_reference.trim(),
    notes: input.notes.trim(),
    attachment_ids_json: JSON.stringify(input.image_url ? [input.image_url.trim()] : []),
    version_status: "DRAFT",
    created_at: ts,
    created_by: active.user.id,
  });

  if (input.options.length > 0) {
    await questionsRepo.insertOptions(
      input.options.map((o, idx) => ({
        question_version_id: versionId,
        option_key: o.option_key,
        content_html: o.content_html.trim(),
        match_target_text: o.match_target_text.trim(),
        is_correct: o.is_correct,
        sort_order: o.sort_order ?? idx + 1,
        attachment_id: o.attachment_id,
      }))
    );
  }

  const question = await questionsRepo.insertQuestion({
    id: questionId,
    code: generateQuestionCode(cls.code, existingAll.length),
    class_id: cls.id,
    subject_id: sub.id,
    lesson_id: hierarchyCheck.uniqueLessonIds[0] ?? "",
    topic_id: input.topic_id,
    content_group: sub.content_group,
    question_type: input.question_type,
    difficulty_level: input.difficulty_level,
    status: "DRAFT",
    current_version_id: versionId,
    approved_version_id: "",
    content_hash: contentHash,
    usage_count: 0,
    last_used_at: "",
    created_at: ts,
    updated_at: ts,
    created_by: active.user.id,
    updated_by: active.user.id,
  });

  if (hierarchyCheck.uniqueLessonIds.length > 0) {
    await syncQuestionLessons(
      question.id,
      hierarchyCheck.uniqueLessonIds,
      cls.id,
      active.user.id
    );
  }

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "QUESTION_CREATE",
    entityType: "Question",
    entityId: question.id,
    changes: {
      code: question.code,
      question_type: question.question_type,
      content_group: question.content_group,
      batchImportId: options?.batchImportId ?? "",
    },
  });

  if (input.submit_immediately) {
    await submitQuestionForApproval(active, question.id, {
      batchImportId: options?.batchImportId,
    });
    return (await questionsRepo.findQuestionById(question.id))!;
  }

  return question;
}

/**
 * Edits a question by creating a NEW QuestionVersion (immutable version history).
 * Hard Invariant INV-04: If the question is already APPROVED, the existing approved_version_id
 * is preserved intact, while the new version is placed into PENDING for re-approval!
 */
export async function editQuestion(
  actor: ActorContext | null,
  questionId: string,
  rawInput: unknown
): Promise<QuestionRecord> {
  const active = assertPermission(actor, "questions", "EDIT");
  const existing = await questionsRepo.findQuestionById(questionId);
  if (!existing) {
    throw new AuthorizationError("Không tìm thấy câu hỏi.", 404, "NOT_FOUND");
  }

  const isAdminOrApprover = active.roles.some((r) =>
    ["SUPER_ADMIN", "EDUCATION_ADMIN", "PRIEST_APPROVER", "SENIOR_LEADER_APPROVER"].includes(r)
  );
  if (!isAdminOrApprover && existing.created_by !== active.user.id) {
    throw new AuthorizationError(
      "Giáo viên chỉ được chỉnh sửa câu hỏi do chính mình tạo.",
      403,
      "FORBIDDEN_OWNER"
    );
  }

  const input = createQuestionSchema.parse(rawInput);
  await departmentClassService.assertValidDepartmentClass(active, {
    departmentId: input.department_id,
    classId: input.class_id,
  });
  const mergedLessonIds = Array.from(
    new Set([
      ...(input.lesson_ids ?? []).map((x) => x.trim()).filter(Boolean),
      ...(input.lesson_id?.trim() ? [input.lesson_id.trim()] : []),
    ])
  );
  const hierarchyCheck = await assertValidHierarchyAndLessons({
    departmentId: input.department_id || undefined,
    classId: input.class_id,
    lessonIds: mergedLessonIds,
    requireLessons: input.require_lessons,
  });

  await assertValidTopicForSubject({
    topicId: input.topic_id,
    subjectId: input.subject_id,
    requireTopic: input.require_topic,
  });
  const versions = await questionsRepo.listVersionsByQuestion(questionId);
  const nextVersionNumber =
    versions.length > 0 ? Math.max(...versions.map((v) => v.version_number)) + 1 : 1;

  const ts = nowIso();
  const newVersionId = createId("qvr");
  const wasApproved = existing.status === "APPROVED" && Boolean(existing.approved_version_id);

  await questionsRepo.insertVersion({
    id: newVersionId,
    question_id: questionId,
    version_number: nextVersionNumber,
    stem_html: input.stem_html.trim(),
    passage_text: input.passage_text.trim(),
    scripture_citation: input.scripture_citation.trim(),
    answer_key_json: JSON.stringify({ text: input.answer_key_text.trim() }),
    explanation_html: input.explanation_html.trim(),
    rubric_json: JSON.stringify({ text: input.rubric_text.trim() }),
    suggested_points: input.suggested_points,
    source_reference: input.source_reference.trim(),
    notes: input.notes.trim(),
    attachment_ids_json: JSON.stringify(input.image_url ? [input.image_url.trim()] : []),
    version_status: "DRAFT",
    created_at: ts,
    created_by: active.user.id,
  });

  if (input.options.length > 0) {
    await questionsRepo.insertOptions(
      input.options.map((o, idx) => ({
        question_version_id: newVersionId,
        option_key: o.option_key,
        content_html: o.content_html.trim(),
        match_target_text: o.match_target_text.trim(),
        is_correct: o.is_correct,
        sort_order: o.sort_order ?? idx + 1,
        attachment_id: o.attachment_id,
      }))
    );
  }

  const contentHash = computeQuestionHash(
    input.stem_html,
    input.subject_id,
    input.class_id
  );

  // If already APPROVED, keep status="APPROVED" & approved_version_id intact while
  // pointing current_version_id to the new version and automatically submitting it for QL-01!
  await questionsRepo.updateQuestion(questionId, {
    class_id: input.class_id,
    subject_id: input.subject_id,
    lesson_id: hierarchyCheck.uniqueLessonIds[0] ?? "",
    topic_id: input.topic_id,
    question_type: input.question_type,
    difficulty_level: input.difficulty_level,
    current_version_id: newVersionId,
    status: wasApproved ? "APPROVED" : "DRAFT",
    content_hash: contentHash,
    updated_by: active.user.id,
  });

  await syncQuestionLessons(
    questionId,
    hierarchyCheck.uniqueLessonIds,
    input.class_id,
    active.user.id
  );

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "QUESTION_NEW_VERSION",
    entityType: "Question",
    entityId: questionId,
    changes: {
      newVersionId,
      versionNumber: nextVersionNumber,
      preservedApprovedVersionId: existing.approved_version_id,
    },
  });

  if (wasApproved || input.submit_immediately) {
    await submitQuestionForApproval(active, questionId);
  }

  return (await questionsRepo.findQuestionById(questionId))!;
}

export async function duplicateQuestion(
  actor: ActorContext | null,
  questionId: string
): Promise<QuestionRecord> {
  const detail = await getQuestionDetailForActor(actor, questionId);
  const ver = detail.current_version;
  if (!ver) {
    throw new AuthorizationError("Câu hỏi không có phiên bản để sao chép.", 400);
  }
  const answerObj = JSON.parse(ver.answer_key_json || "{}") as { text?: string };
  const rubricObj = JSON.parse(ver.rubric_json || "{}") as { text?: string };
  const attachments = JSON.parse(ver.attachment_ids_json || "[]") as string[];

  return createQuestion(actor, {
    department_id: detail.department_id,
    class_id: detail.class_id,
    subject_id: detail.subject_id,
    lesson_id: detail.lesson_id,
    lesson_ids: detail.lesson_ids,
    topic_id: detail.topic_id,
    question_type: detail.question_type,
    difficulty_level: detail.difficulty_level,
    stem_html: `[Bản sao] ${ver.stem_html}`,
    passage_text: ver.passage_text,
    scripture_citation: ver.scripture_citation,
    options: detail.options.map((o) => ({
      option_key: o.option_key,
      content_html: o.content_html,
      match_target_text: o.match_target_text,
      is_correct: o.is_correct,
      sort_order: o.sort_order,
    })),
    answer_key_text: answerObj.text ?? "",
    explanation_html: ver.explanation_html,
    rubric_text: rubricObj.text ?? "",
    suggested_points: ver.suggested_points,
    source_reference: ver.source_reference,
    notes: ver.notes,
    image_url: attachments[0] ?? "",
    submit_immediately: false,
  });
}

export async function archiveQuestion(
  actor: ActorContext | null,
  questionId: string
): Promise<QuestionRecord> {
  const active = assertPermission(actor, "questions", "DELETE");
  const existing = await questionsRepo.findQuestionById(questionId);
  if (!existing) throw new AuthorizationError("Không tìm thấy câu hỏi.", 404);

  const updated = await questionsRepo.updateQuestion(questionId, {
    status: "ARCHIVED",
    updated_by: active.user.id,
  });

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "QUESTION_ARCHIVE",
    entityType: "Question",
    entityId: questionId,
    changes: { status_before: existing.status, status_after: "ARCHIVED" },
  });

  return updated!;
}

export async function restoreQuestion(
  actor: ActorContext | null,
  questionId: string
): Promise<QuestionRecord> {
  const active = assertPermission(actor, "questions", "RESTORE");
  const existing = await questionsRepo.findQuestionById(questionId);
  if (!existing) throw new AuthorizationError("Không tìm thấy câu hỏi.", 404);

  const restoredStatus: QuestionStatus = existing.approved_version_id
    ? "APPROVED"
    : "DRAFT";

  const updated = await questionsRepo.updateQuestion(questionId, {
    status: restoredStatus,
    updated_by: active.user.id,
  });

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "QUESTION_RESTORE",
    entityType: "Question",
    entityId: questionId,
    changes: { status_before: existing.status, status_after: restoredStatus },
  });

  return updated!;
}

