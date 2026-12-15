import { beforeEach, describe, expect, it } from "vitest";
import { setTableStoreForTests } from "@/lib/db";
import { MemoryTableStore } from "@/lib/db/memory-store";
import { approvalsRepo, questionsRepo } from "@/lib/db/question-repositories";
import { rbacRepo, usersRepo } from "@/lib/db/repositories";
import { loadActorContextByEmail } from "@/lib/rbac/authorization";
import { reviewSubmission } from "@/lib/services/approval-service";
import { createClass } from "@/lib/services/class-service";
import { createTopic } from "@/lib/services/curriculum-service";
import { getExamDetailForActor } from "@/lib/services/exam-generator-service";
import { createQuestion, editQuestion } from "@/lib/services/question-service";
import { createSubject } from "@/lib/services/subject-service";
import { AiExamBuilderAgent } from "@/modules/ai-core/agents/exam-builder-agent";

async function seedExamWorld() {
  const adminU = await usersRepo.create({
    email: "admin@church.org",
    full_name: "Quản trị tối cao",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(adminU.id, ["SUPER_ADMIN"], "system");

  const teacherU = await usersRepo.create({
    email: "gv@church.org",
    full_name: "Giáo lý viên",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(teacherU.id, ["TEACHER_LEADER"], "system");
  await rbacRepo.setUserScopes(
    teacherU.id,
    [{ scope_type: "ALL", scope_id: "*", can_approve: false }],
    "system"
  );

  const admin = (await loadActorContextByEmail("admin@church.org"))!;
  const teacher = (await loadActorContextByEmail("gv@church.org"))!;

  const cls = await createClass(admin, {
    code: "THEM_SUC_1",
    name: "Thêm Sức 1",
    node_type: "CLASS",
    parent_id: "cls_sector_thieu",
  });

  const subject = await createSubject(admin, {
    code: "SH_TS1",
    name: "Sinh Hoạt Thiếu Nhi",
    content_group: "GENERAL",
    class_ids: [cls.id],
  });

  const topic = await createTopic(admin, {
    subject_id: subject.id,
    code: "CD_PHONG_TRAO",
    name: "Phong trào Thiếu Nhi",
    content_group: "GENERAL",
  });

  // Create 3 APPROVED questions
  const approvedIds: string[] = [];
  for (let i = 1; i <= 3; i++) {
    const q = await createQuestion(teacher, {
      department_id: "cls_sector_thieu",
      class_id: cls.id,
      subject_id: subject.id,
      topic_id: topic.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: i === 3 ? "UNDERSTAND" : "REMEMBER",
      stem_html: `Câu hỏi chính thức số ${i} đã phê duyệt?`,
      options: [
        { option_key: "A", content_html: `Đáp án đúng ${i}`, is_correct: true },
        { option_key: "B", content_html: `Đáp án sai ${i}`, is_correct: false },
      ],
      submit_immediately: true,
    });
    approvedIds.push(q.id);
  }

  const subs = await approvalsRepo.listSubmissions();
  for (const s of subs) {
    await reviewSubmission(admin, s.id, { action: "APPROVE" });
  }

  // Create 2 UNAPPROVED questions (1 DRAFT, 1 PENDING) -> MUST NEVER appear in exams!
  const draftQ = await createQuestion(teacher, {
    department_id: "cls_sector_thieu",
    class_id: cls.id,
    subject_id: subject.id,
    topic_id: topic.id,
    question_type: "SINGLE_CHOICE",
    difficulty_level: "REMEMBER",
    stem_html: "Câu hỏi BẢN NHÁP tuyệt đối không được vào đề?",
    options: [
      { option_key: "A", content_html: "Đúng", is_correct: true },
      { option_key: "B", content_html: "Sai", is_correct: false },
    ],
    submit_immediately: false,
  });

  const pendingQ = await createQuestion(teacher, {
    department_id: "cls_sector_thieu",
    class_id: cls.id,
    subject_id: subject.id,
    topic_id: topic.id,
    question_type: "SINGLE_CHOICE",
    difficulty_level: "REMEMBER",
    stem_html: "Câu hỏi CHỜ DUYỆT tuyệt đối không được vào đề?",
    options: [
      { option_key: "A", content_html: "Đúng", is_correct: true },
      { option_key: "B", content_html: "Sai", is_correct: false },
    ],
    submit_immediately: true,
  });

  return { admin, teacher, cls, subject, topic, approvedIds, draftQ, pendingQ };
}

describe("Phase 4 – AI Exam Intelligence (AI-AT-011 to AI-AT-015)", () => {
  beforeEach(() => {
    setTableStoreForTests(new MemoryTableStore({ seed: true }));
  });

  it("AI-AT-011: proposes balanced blueprint matrix and counts only APPROVED inventory", async () => {
    const { admin, cls, subject } = await seedExamWorld();
    const proposal = await AiExamBuilderAgent.proposeBlueprint(admin, {
      department_id: "cls_sector_thieu",
      class_id: cls.id,
      subject_id: subject.id,
      title: "Ma trận AI Giữa kỳ",
      total_questions: 3,
      total_points: 10,
      duration_minutes: 45,
      save_as_draft: true,
    });

    expect(proposal.totalQuestions).toBe(3);
    expect(proposal.totalApprovedAvailable).toBe(3); // Excludes DRAFT & PENDING
    expect(proposal.savedBlueprintId).toBeTruthy();
    const sumPts = proposal.rows.reduce((s, r) => s + r.total_points, 0);
    expect(Math.abs(sumPts - 10)).toBeLessThanOrEqual(0.05);
  });

  it("AI-AT-012, AI-AT-013, AI-AT-014 & AI-AT-015: builds 4 variants (A/B/C/D) from APPROVED only, keeps immutable snapshot when source edited", async () => {
    const { admin, teacher, cls, subject, approvedIds, draftQ, pendingQ } =
      await seedExamWorld();

    // AI-AT-012 & AI-AT-013: Build 4 variants (A/B/C/D)
    const built = await AiExamBuilderAgent.buildSmartExam(admin, {
      department_id: "cls_sector_thieu",
      class_id: cls.id,
      subject_id: subject.id,
      title: "Thi Học Kỳ I – Thêm Sức 1",
      duration_minutes: 45,
      total_points: 9,
      question_count: 3,
      variant_count: 4,
    });

    expect(built.equivalenceReport).toHaveLength(4);
    expect(built.equivalenceReport.map((v) => v.variantLabel)).toEqual([
      "Đề A",
      "Đề B",
      "Đề C",
      "Đề D",
    ]);

    for (const v of built.exam.versions) {
      expect(v.questions).toHaveLength(3);
      for (const eq of v.questions) {
        // Strictly APPROVED only
        expect(approvedIds).toContain(eq.source_question_id);
        expect(eq.source_question_id).not.toBe(draftQ.id);
        expect(eq.source_question_id).not.toBe(pendingQ.id);
      }
    }

    // AI-AT-015: Edit an APPROVED source question -> creates v2 requiring re-approval, keeps v1 approved
    const firstApprovedId = approvedIds[0];
    const edited = await editQuestion(teacher, firstApprovedId, {
      department_id: "cls_sector_thieu",
      class_id: cls.id,
      subject_id: subject.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      stem_html: "NỘI DUNG MỚI V2 SAU KHI SỬA CÂU ĐÃ DUYỆT?",
      options: [
        { option_key: "A", content_html: "Đáp án mới", is_correct: true },
        { option_key: "B", content_html: "Đáp án khác", is_correct: false },
      ],
      submit_immediately: true,
    });
    const newVer = await questionsRepo.findVersionById(edited.current_version_id);
    expect(newVer?.version_number).toBe(2);
    expect(newVer?.version_status).toBe("PENDING");
    expect(edited.approved_version_id).not.toBe(edited.current_version_id);

    // AI-AT-014: Re-read generated exam -> frozen snapshot MUST remain completely unchanged!
    const reloaded = await getExamDetailForActor(admin, built.exam.id);
    const allSnapshotStems = reloaded.versions.flatMap((v) =>
      v.questions.map((q) => q.snapshot.stem_html)
    );
    expect(
      allSnapshotStems.some((s) => s.includes("NỘI DUNG MỚI V2"))
    ).toBe(false);
    expect(
      allSnapshotStems.some((s) => s.includes("Câu hỏi chính thức số 1 đã phê duyệt?"))
    ).toBe(true);
  });
});
