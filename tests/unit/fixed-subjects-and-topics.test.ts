import { beforeEach, describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { setTableStoreForTests } from "@/lib/db";
import { MemoryTableStore } from "@/lib/db/memory-store";
import { curriculumRepo } from "@/lib/db/curriculum-repositories";
import { approvalsRepo } from "@/lib/db/question-repositories";
import { rbacRepo, usersRepo } from "@/lib/db/repositories";
import { loadActorContextByEmail } from "@/lib/rbac/authorization";
import { reviewSubmission } from "@/lib/services/approval-service";
import { validateImportRows } from "@/lib/services/bulk-import-service";
import { createClass } from "@/lib/services/class-service";
import { ExamGeneratorService } from "@/lib/services/exam-generator-service";
import { createQuestion } from "@/lib/services/question-service";
import { listSubjectsForActor } from "@/lib/services/subject-service";
import { excelTemplateService } from "@/modules/imports/application/excel-template-service";
import { auditLegacySubjectsAndTopicsMigration } from "@/modules/questions/application/question-lesson-service";

async function seedFixedSubjectsWorld() {
  const adminU = await usersRepo.create({
    email: "admin@church.org",
    full_name: "Super Admin",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(adminU.id, ["SUPER_ADMIN"], "system");

  const seniorU = await usersRepo.create({
    email: "senior@church.org",
    full_name: "Huynh trưởng cấp cao",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(seniorU.id, ["SENIOR_LEADER_APPROVER"], "system");
  await rbacRepo.setUserScopes(
    seniorU.id,
    [{ scope_type: "ALL", scope_id: "*", can_approve: true }],
    "system"
  );

  const priestU = await usersRepo.create({
    email: "priest@church.org",
    full_name: "Cha xứ",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(priestU.id, ["PRIEST_APPROVER"], "system");
  await rbacRepo.setUserScopes(
    priestU.id,
    [{ scope_type: "ALL", scope_id: "*", can_approve: true }],
    "system"
  );

  const teacherU = await usersRepo.create({
    email: "teacher@church.org",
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
  const senior = (await loadActorContextByEmail("senior@church.org"))!;
  const priest = (await loadActorContextByEmail("priest@church.org"))!;
  const teacher = (await loadActorContextByEmail("teacher@church.org"))!;

  const subjects = await listSubjectsForActor(admin);
  const clsChien1 = await createClass(admin, {
    code: "CHIEN_CON_1",
    name: "Chiên Con 1",
    node_type: "CLASS",
    parent_id: "cls_sector_chien",
    sort_order: 1,
    status: "ACTIVE",
  });

  const topicGiaoLy = await curriculumRepo.createTopic({
    subject_id: "sub_giao_ly",
    lesson_id: "",
    code: "CD_BI_TICH",
    name: "Bí tích Thánh Thể",
    content_group: "DOCTRINE",
    created_by: admin.user.id,
  });

  const topicKinhThanh = await curriculumRepo.createTopic({
    subject_id: "sub_kinh_thanh",
    lesson_id: "",
    code: "CD_PHUC_AM",
    name: "Tin Mừng Matthêu",
    content_group: "BIBLE",
    created_by: admin.user.id,
  });

  return {
    admin,
    senior,
    priest,
    teacher,
    subjects,
    clsChien1,
    topicGiaoLy,
    topicKinhThanh,
  };
}

describe("Fixed 2 System Subjects (Giáo lý & Kinh Thánh) + Topic Hierarchy & Exam Scope", () => {
  beforeEach(() => {
    setTableStoreForTests(new MemoryTableStore({ seed: true }));
  });

  it("always returns exactly 2 fixed subjects (GIAO_LY & KINH_THANH) and blocks cross-subject topic mismatches", async () => {
    const { teacher, subjects, clsChien1, topicGiaoLy, topicKinhThanh } =
      await seedFixedSubjectsWorld();

    expect(subjects.map((s) => ({ code: s.code, name: s.name }))).toEqual([
      { code: "GIAO_LY", name: "Giáo lý" },
      { code: "KINH_THANH", name: "Kinh Thánh" },
    ]);

    // Missing topic when require_topic=true -> REJECTED
    await expect(
      createQuestion(teacher, {
        department_id: "cls_sector_chien",
        class_id: clsChien1.id,
        subject_id: "sub_giao_ly",
        topic_id: "",
        require_topic: true,
        question_type: "SINGLE_CHOICE",
        difficulty_level: "REMEMBER",
        stem_html: "Câu hỏi thiếu chủ đề?",
        options: [
          { option_key: "A", content_html: "A", is_correct: true },
          { option_key: "B", content_html: "B", is_correct: false },
        ],
      })
    ).rejects.toThrow(/Chủ đề/i);

    // Cross-subject mismatch: Giáo lý question + Kinh Thánh topic -> REJECTED
    await expect(
      createQuestion(teacher, {
        department_id: "cls_sector_chien",
        class_id: clsChien1.id,
        subject_id: "sub_giao_ly",
        topic_id: topicKinhThanh.id,
        require_topic: true,
        question_type: "SINGLE_CHOICE",
        difficulty_level: "REMEMBER",
        stem_html: "Câu hỏi Giáo lý gắn nhầm chủ đề Kinh Thánh?",
        options: [
          { option_key: "A", content_html: "A", is_correct: true },
          { option_key: "B", content_html: "B", is_correct: false },
        ],
      })
    ).rejects.toThrow(/không thuộc Môn học/i);

    // Valid: Giáo lý + Giáo lý topic -> SUCCEEDS
    const okQ = await createQuestion(teacher, {
      department_id: "cls_sector_chien",
      class_id: clsChien1.id,
      subject_id: "sub_giao_ly",
      topic_id: topicGiaoLy.id,
      require_topic: true,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      stem_html: "Bí tích Thánh Thể được Chúa Giêsu thiết lập khi nào?",
      options: [
        { option_key: "A", content_html: "Bữa Tiệc Ly", is_correct: true },
        { option_key: "B", content_html: "Lễ Ngũ Tuần", is_correct: false },
      ],
    });
    expect(okQ.subject_id).toBe("sub_giao_ly");
    expect(okQ.topic_id).toBe(topicGiaoLy.id);
  });

  it("generates Excel template with exactly 2 fixed subjects and rejects missing/mismatched subject or topic on import", async () => {
    const { teacher, topicGiaoLy, topicKinhThanh } = await seedFixedSubjectsWorld();

    const buf = await excelTemplateService.generateDynamicTemplateBuffer();
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf as unknown as ArrayBuffer);

    const subSheet = wb.getWorksheet("DANH_MUC_MON_HOC")!;
    expect(subSheet).toBeDefined();
    expect(subSheet.rowCount).toBe(3); // 1 header + 2 fixed subjects
    expect(subSheet.getRow(2).getCell(1).value).toBe("GIAO_LY");
    expect(subSheet.getRow(3).getCell(1).value).toBe("KINH_THANH");

    const validated = await validateImportRows(
      teacher,
      [
        {
          rowNumber: 2,
          department_code: "CHIEN",
          class_code: "CHIEN_CON_1",
          subject_code: "GIAO_LY",
          topic_code: topicGiaoLy.code,
          question_type: "SINGLE_CHOICE",
          difficulty_level: "REMEMBER",
          stem_html: "Câu hỏi hợp lệ môn Giáo lý?",
          option_a: "A",
          option_b: "B",
          option_c: "",
          option_d: "",
          correct_answer: "A",
          explanation_html: "",
          suggested_points: "1",
          source_reference: "",
          passage_text: "",
          scripture_citation: "",
          format: "V2_HIERARCHICAL",
        },
        {
          rowNumber: 3,
          department_code: "CHIEN",
          class_code: "CHIEN_CON_1",
          subject_code: "", // Missing subject -> MUST NOT auto-assign
          topic_code: topicGiaoLy.code,
          question_type: "SINGLE_CHOICE",
          difficulty_level: "REMEMBER",
          stem_html: "Câu hỏi thiếu môn học?",
          option_a: "A",
          option_b: "B",
          option_c: "",
          option_d: "",
          correct_answer: "A",
          explanation_html: "",
          suggested_points: "1",
          source_reference: "",
          passage_text: "",
          scripture_citation: "",
          format: "V2_HIERARCHICAL",
        },
        {
          rowNumber: 4,
          department_code: "CHIEN",
          class_code: "CHIEN_CON_1",
          subject_code: "GIAO_LY",
          topic_code: topicKinhThanh.code, // Cross-subject mismatch!
          question_type: "SINGLE_CHOICE",
          difficulty_level: "REMEMBER",
          stem_html: "Câu hỏi gắn chéo chủ đề Kinh Thánh?",
          option_a: "A",
          option_b: "B",
          option_c: "",
          option_d: "",
          correct_answer: "A",
          explanation_html: "",
          suggested_points: "1",
          source_reference: "",
          passage_text: "",
          scripture_citation: "",
          format: "V2_HIERARCHICAL",
        },
      ],
      { requireTopic: true }
    );

    expect(validated[0].valid).toBe(true);
    expect(validated[1].valid).toBe(false);
    expect(validated[2].valid).toBe(false);
  });

  it("generates exams strictly within selected Subject + Topics and audits legacy data non-destructively", async () => {
    const { admin, senior, priest, teacher, clsChien1, topicGiaoLy, topicKinhThanh } =
      await seedFixedSubjectsWorld();

    // Create & 2-step approve 3 Giáo lý questions (topicGiaoLy) and 2 Kinh Thánh questions (topicKinhThanh)
    for (let i = 1; i <= 3; i++) {
      const q = await createQuestion(teacher, {
        department_id: "cls_sector_chien",
        class_id: clsChien1.id,
        subject_id: "sub_giao_ly",
        topic_id: topicGiaoLy.id,
        require_topic: true,
        question_type: "SINGLE_CHOICE",
        difficulty_level: "REMEMBER",
        stem_html: `Câu Giáo lý số ${i}?`,
        options: [
          { option_key: "A", content_html: "Đúng", is_correct: true },
          { option_key: "B", content_html: "Sai", is_correct: false },
        ],
        submit_immediately: true,
      });
      const sub = (await approvalsRepo.listSubmissions()).find(
        (s) => s.question_id === q.id
      )!;
      await reviewSubmission(senior, sub.id, { action: "APPROVE" });
      await reviewSubmission(priest, sub.id, { action: "APPROVE" });
    }

    const qKt = await createQuestion(teacher, {
      department_id: "cls_sector_chien",
      class_id: clsChien1.id,
      subject_id: "sub_kinh_thanh",
      topic_id: topicKinhThanh.id,
      require_topic: true,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      stem_html: "Câu Kinh Thánh số 1?",
      options: [
        { option_key: "A", content_html: "Đúng", is_correct: true },
        { option_key: "B", content_html: "Sai", is_correct: false },
      ],
      submit_immediately: true,
    });
    const subKt = (await approvalsRepo.listSubmissions()).find(
      (s) => s.question_id === qKt.id
    )!;
    await reviewSubmission(senior, subKt.id, { action: "APPROVE" });
    await reviewSubmission(priest, subKt.id, { action: "APPROVE" });

    const examSvc = new ExamGeneratorService();

    // Selecting Giáo lý + topicGiaoLy requesting 3 questions -> succeeds with ONLY Giáo lý questions
    const exam = await examSvc.generate(admin, {
      title: "Đề kiểm tra Giáo lý",
      department_id: "cls_sector_chien",
      class_id: clsChien1.id,
      subject_id: "sub_giao_ly",
      selected_topic_ids: [topicGiaoLy.id],
      require_topics: true,
      selection_mode: "AUTO",
      question_count: 3,
      total_points: 10,
    });
    expect(exam.versions[0].questions).toHaveLength(3);
    expect(
      exam.versions[0].questions.every((q) => q.snapshot.topic_id === topicGiaoLy.id)
    ).toBe(true);

    // Selecting Giáo lý + topicKinhThanh -> REJECTED
    await expect(
      examSvc.generate(admin, {
        title: "Đề sai chủ đề",
        department_id: "cls_sector_chien",
        class_id: clsChien1.id,
        subject_id: "sub_giao_ly",
        selected_topic_ids: [topicKinhThanh.id],
        require_topics: true,
        selection_mode: "AUTO",
        question_count: 1,
        total_points: 10,
      })
    ).rejects.toThrow(/không thuộc Môn học/i);

    const audit = await auditLegacySubjectsAndTopicsMigration();
    expect(audit.totalQuestions).toBe(4);
    expect(audit.validFixedSubjectCount).toBe(4);
    expect(audit.legacySubjectNeedsReviewCount).toBe(0);
  });
});

