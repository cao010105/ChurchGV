import { beforeEach, describe, expect, it } from "vitest";
import { setTableStoreForTests } from "@/lib/db";
import { MemoryTableStore } from "@/lib/db/memory-store";
import { questionsRepo } from "@/lib/db/question-repositories";
import { rbacRepo, usersRepo } from "@/lib/db/repositories";
import { loadActorContextByEmail } from "@/lib/rbac/authorization";
import { createClass } from "@/lib/services/class-service";
import { createLesson, createTopic } from "@/lib/services/curriculum-service";
import { createSubject } from "@/lib/services/subject-service";
import { AiQuestionCreatorAgent } from "@/modules/ai-core/agents/question-creator-agent";
import { AiQuestionReviewerAgent } from "@/modules/ai-core/agents/question-reviewer-agent";
import { AiDuplicateClassifierAgent } from "@/modules/ai-core/agents/duplicate-classifier-agent";
import { aiReviewsRepo } from "@/modules/ai-core/infrastructure/ai-repositories";

async function seedCatalogAndActors() {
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

  const clsChien1 = await createClass(admin, {
    code: "CHIEN_1",
    name: "Chiên Con 1",
    node_type: "CLASS",
    parent_id: "cls_sector_chien",
  });

  const clsAu1 = await createClass(admin, {
    code: "AU_1",
    name: "Ấu Nhi 1",
    node_type: "CLASS",
    parent_id: "cls_sector_au",
  });

  const subject = await createSubject(admin, {
    code: "GL_CB",
    name: "Giáo Lý Căn Bản",
    content_group: "DOCTRINE",
    class_ids: [clsChien1.id, clsAu1.id],
  });

  const lesson = await createLesson(admin, {
    department_id: "cls_sector_chien",
    class_id: clsChien1.id,
    subject_id: subject.id,
    lesson_number: 1,
    title: "Bí Tích Rửa Tội",
  });

  const topic = await createTopic(admin, {
    subject_id: subject.id,
    lesson_id: lesson.id,
    code: "CD_BI_TICH_RUA_TOI",
    name: "Bí Tích Rửa Tội",
    content_group: "DOCTRINE",
    memorize_points: "Bí Tích Rửa Tội làm ta trở nên con cái Thiên Chúa.",
  });

  return { admin, teacher, clsChien1, clsAu1, subject, lesson, topic };
}

describe("Phase 2 – AI Question Intelligence (AI-AT-001 to AI-AT-006)", () => {
  beforeEach(() => {
    setTableStoreForTests(new MemoryTableStore({ seed: true }));
  });

  it("AI-AT-001 & AI-AT-002: generates questions by Department -> Class, rejects mismatch, and saves strictly as DRAFT", async () => {
    const { teacher, clsChien1, clsAu1, subject, lesson, topic } =
      await seedCatalogAndActors();

    // Reject cross-department mismatch (Chien dept + Au class)
    await expect(
      AiQuestionCreatorAgent.generate(teacher, {
        department_id: "cls_sector_chien",
        class_id: clsAu1.id,
        subject_id: subject.id,
        question_type: "SINGLE_CHOICE",
        difficulty_level: "REMEMBER",
        quantity: 2,
      })
    ).rejects.toThrowError(/không thuộc/i);

    // Valid Department -> Class generation
    const out = await AiQuestionCreatorAgent.generate(teacher, {
      department_id: "cls_sector_chien",
      class_id: clsChien1.id,
      subject_id: subject.id,
      lesson_id: lesson.id,
      topic_id: topic.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      quantity: 2,
    });
    expect(out.questions).toHaveLength(2);
    expect(out.className).toBe("Chiên Con 1");
    expect(out.departmentName).toContain("Chiên");

    // Save drafts -> MUST be DRAFT, NEVER APPROVED
    const saved = await AiQuestionCreatorAgent.saveDrafts(teacher, {
      department_id: "cls_sector_chien",
      class_id: clsChien1.id,
      subject_id: subject.id,
      lesson_id: lesson.id,
      topic_id: topic.id,
      questions: out.questions,
    });
    expect(saved.savedCount).toBe(2);
    expect(saved.status).toBe("DRAFT");

    const bank = await questionsRepo.loadBankSnapshot();
    const created = bank.questions.filter((q) => saved.questionIds.includes(q.id));
    expect(created).toHaveLength(2);
    for (const q of created) {
      expect(q.status).toBe("DRAFT");
      expect(q.approved_version_id).toBe("");
    }
  });

  it("AI-AT-003: generates questions grounded in provided source document text", async () => {
    const { teacher, clsChien1, subject, topic } = await seedCatalogAndActors();
    const out = await AiQuestionCreatorAgent.generate(teacher, {
      department_id: "cls_sector_chien",
      class_id: clsChien1.id,
      subject_id: subject.id,
      topic_id: topic.id,
      question_type: "TRUE_FALSE",
      difficulty_level: "UNDERSTAND",
      quantity: 1,
      source_text:
        "Bí tích Rửa Tội là cửa ngõ dẫn vào đời sống Thánh Thần và mở lối vào các bí tích khác.",
    });

    expect(out.questions).toHaveLength(1);
    expect(out.questions[0].options).toHaveLength(2);
    expect(out.questions[0].source_reference).toContain("Tài liệu");
  });

  it("AI-AT-004: flags missing/invalid correct answers as FAIL and persists to AI_Reviews", async () => {
    const { teacher } = await seedCatalogAndActors();
    const report = await AiQuestionReviewerAgent.review(teacher, {
      question_id: "qst_test_bad",
      stem_html: "Có mấy Bí Tích trong Hội Thánh Công giáo?",
      question_type: "SINGLE_CHOICE",
      content_group: "DOCTRINE",
      options: [
        { option_key: "A", content_html: "5 Bí Tích", is_correct: false },
        { option_key: "B", content_html: "7 Bí Tích", is_correct: false },
      ],
    });

    expect(report.aiStatus).toBe("FAIL");
    expect(report.errors.some((e) => e.includes("chưa có đáp án đúng"))).toBe(true);
    expect(report.requiresPriestCheck).toBe(true);

    const savedReviews = await aiReviewsRepo.listByQuestion("qst_test_bad");
    expect(savedReviews).toHaveLength(1);
    expect(savedReviews[0].ai_status).toBe("FAIL");
  });

  it("AI-AT-005 & AI-AT-006: detects exact duplicate questions without deleting and classifies question with Scripture ref", async () => {
    const { teacher, clsChien1, subject, lesson, topic } =
      await seedCatalogAndActors();

    // Save 1 draft question into bank
    const draft = {
      stem_html: "Bí Tích Rửa Tội mang lại ân sủng nào cho người lãnh nhận?",
      question_type: "SINGLE_CHOICE" as const,
      difficulty_level: "REMEMBER" as const,
      options: [
        { option_key: "A", content_html: "Trở nên con cái Thiên Chúa", is_correct: true },
        { option_key: "B", content_html: "Không có thay đổi", is_correct: false },
      ],
      answer_key_text: "",
      explanation_html: "Theo giáo lý Công giáo.",
      scripture_citation: "",
      source_reference: "Giáo lý",
      evidence_warning: "",
      suggested_points: 1,
    };
    const saved = await AiQuestionCreatorAgent.saveDrafts(teacher, {
      department_id: "cls_sector_chien",
      class_id: clsChien1.id,
      subject_id: subject.id,
      lesson_id: lesson.id,
      topic_id: topic.id,
      questions: [draft],
    });

    // AI-AT-005: Duplicate check
    const dup = await AiDuplicateClassifierAgent.detectDuplicates(teacher, {
      stem_html: "Bí Tích Rửa Tội mang lại ân sủng nào cho người lãnh nhận?",
    });
    expect(dup.overallLevel).toBe("EXACT_DUPLICATE");
    expect(dup.matches.length).toBeGreaterThanOrEqual(1);
    expect(dup.matches[0].questionId).toBe(saved.questionIds[0]);

    // Verify original question was NOT auto-deleted
    const bankAfter = await questionsRepo.loadBankSnapshot();
    expect(bankAfter.questions.some((q) => q.id === saved.questionIds[0])).toBe(true);

    // AI-AT-006: Smart classification + Scripture ref detection
    const cls = await AiDuplicateClassifierAgent.classifyQuestion(teacher, {
      stem_html:
        "Hãy giải thích ý nghĩa câu Kinh Thánh Mt 5,13-14 về Bí Tích Rửa Tội và sứ mạng làm ánh sáng trần gian?",
    });
    expect(cls.suggestedTopicName).toBe("Bí Tích Rửa Tội");
    expect(cls.detectedScriptureRef).toBe("Mt 5,13-14");
    expect(cls.suggestedDifficulty).toBe("UNDERSTAND");
  });
});

