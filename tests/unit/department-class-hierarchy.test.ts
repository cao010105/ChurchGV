import { beforeEach, describe, expect, it } from "vitest";
import { setTableStoreForTests } from "@/lib/db";
import { MemoryTableStore } from "@/lib/db/memory-store";
import { rbacRepo, usersRepo } from "@/lib/db/repositories";
import { approvalsRepo } from "@/lib/db/question-repositories";
import { loadActorContextByEmail } from "@/lib/rbac/authorization";
import { createClass } from "@/lib/services/class-service";
import { createSubject } from "@/lib/services/subject-service";
import { createLesson, createTopic } from "@/lib/services/curriculum-service";
import {
  createQuestion,
  listQuestionsForActor,
} from "@/lib/services/question-service";
import { reviewSubmission } from "@/lib/services/approval-service";
import { createBlueprint } from "@/lib/services/blueprint-service";
import { generateExam } from "@/lib/services/exam-generator-service";
import { departmentClassService } from "@/modules/classes/application/department-class-service";
import { BusinessRuleError } from "@/shared/domain/errors";

async function seedHierarchy() {
  const adminU = await usersRepo.create({
    email: "admin@church.org",
    full_name: "Super Admin",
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

  // Ngành Chiên -> Chiên Con 1, Chiên Con 2
  const chien1 = await createClass(admin, {
    code: "CHIEN_CON_1",
    name: "Chiên Con 1",
    node_type: "CLASS",
    parent_id: "cls_sector_chien",
  });
  const chien2 = await createClass(admin, {
    code: "CHIEN_CON_2",
    name: "Chiên Con 2",
    node_type: "CLASS",
    parent_id: "cls_sector_chien",
  });

  // Ngành Ấu -> Ấu 1, Ấu 2
  const au1 = await createClass(admin, {
    code: "AU_1",
    name: "Ấu 1",
    node_type: "CLASS",
    parent_id: "cls_sector_au",
  });
  const au2 = await createClass(admin, {
    code: "AU_2",
    name: "Ấu 2",
    node_type: "CLASS",
    parent_id: "cls_sector_au",
  });

  const subject = await createSubject(admin, {
    code: "GL_CHUNG",
    name: "Giáo lý Chung",
    content_group: "GENERAL",
    class_ids: [chien1.id, au1.id],
  });

  const topic = await createTopic(admin, {
    subject_id: subject.id,
    code: "CD_CHUNG",
    name: "Chủ đề Chung",
    content_group: "GENERAL",
  });

  return { admin, teacher, chien1, chien2, au1, au2, subject, topic };
}

describe("Hierarchical Selection Standardization: Ngành (Department) -> Lớp (Class)", () => {
  beforeEach(() => {
    setTableStoreForTests(new MemoryTableStore({ seed: true }));
  });

  it("Test 2, 3, 6: returns strictly classes of the selected department and empty array for department without classes", async () => {
    const { admin, chien1, chien2, au1, au2 } = await seedHierarchy();

    const departments = await departmentClassService.listActiveDepartments(admin);
    expect(departments.map((d) => d.code)).toContain("CHIEN");
    expect(departments.map((d) => d.code)).toContain("AU");

    // Ngành Chiên -> only Chiên Con 1 & Chiên Con 2
    const chienClasses =
      await departmentClassService.listActiveClassesByDepartment(
        admin,
        "cls_sector_chien"
      );
    expect(chienClasses.map((c) => c.id)).toEqual([chien1.id, chien2.id]);
    expect(chienClasses.every((c) => c.departmentId === "cls_sector_chien")).toBe(
      true
    );

    // Ngành Ấu -> only Ấu 1 & Ấu 2
    const auClasses =
      await departmentClassService.listActiveClassesByDepartment(
        admin,
        "cls_sector_au"
      );
    expect(auClasses.map((c) => c.id)).toEqual([au1.id, au2.id]);

    // Ngành Nghĩa (no classes yet) -> empty array, no crash
    const nghiaClasses =
      await departmentClassService.listActiveClassesByDepartment(
        admin,
        "cls_sector_nghia"
      );
    expect(nghiaClasses).toEqual([]);
  });

  it("Test 5: Backend rejects mismatched departmentId + classId (Chiên + Ấu 1) with CLASS_DOES_NOT_BELONG_TO_DEPARTMENT across Lessons, Questions, Blueprints & Exams", async () => {
    const { admin, teacher, au1, subject, topic } = await seedHierarchy();

    // 1. Lesson creation with Chiên + Ấu 1 -> REJECTED
    await expect(
      createLesson(admin, {
        department_id: "cls_sector_chien",
        class_id: au1.id,
        subject_id: subject.id,
        lesson_number: 1,
        title: "Bài học sai ngành",
      })
    ).rejects.toMatchObject({
      code: "CLASS_DOES_NOT_BELONG_TO_DEPARTMENT",
    });

    // 2. Question creation with Chiên + Ấu 1 -> REJECTED
    await expect(
      createQuestion(teacher, {
        department_id: "cls_sector_chien",
        class_id: au1.id,
        subject_id: subject.id,
        topic_id: topic.id,
        question_type: "SINGLE_CHOICE",
        difficulty_level: "REMEMBER",
        stem_html: "Câu hỏi gửi sai quan hệ ngành lớp?",
        options: [
          { option_key: "A", content_html: "Đúng", is_correct: true },
          { option_key: "B", content_html: "Sai", is_correct: false },
        ],
      })
    ).rejects.toThrowError(BusinessRuleError);

    // 3. Blueprint creation with Chiên + Ấu 1 -> REJECTED
    await expect(
      createBlueprint(admin, {
        code: "MT_MISMATCH",
        title: "Ma trận sai ngành",
        department_id: "cls_sector_chien",
        class_id: au1.id,
        subject_id: subject.id,
        total_points: 10,
        duration_minutes: 15,
        items: [
          {
            topic_id: topic.id,
            difficulty_level: "REMEMBER",
            question_type: "ANY",
            question_count: 1,
            points_per_question: 10,
          },
        ],
      })
    ).rejects.toMatchObject({
      code: "CLASS_DOES_NOT_BELONG_TO_DEPARTMENT",
    });

    // 4. Exam generation with Chiên + Ấu 1 -> REJECTED
    await expect(
      generateExam(admin, {
        title: "Đề thi sai ngành",
        department_id: "cls_sector_chien",
        class_id: au1.id,
        subject_id: subject.id,
        selection_mode: "MANUAL",
        selected_question_ids: ["qst_fake"],
        total_points: 10,
      })
    ).rejects.toMatchObject({
      code: "CLASS_DOES_NOT_BELONG_TO_DEPARTMENT",
    });
  });

  it("Test 8: Question Bank & Exam Generator isolate questions strictly by Department -> Class and pass integrity audit", async () => {
    const { admin, teacher, chien1, au1, subject, topic } = await seedHierarchy();

    const qChien = await createQuestion(teacher, {
      department_id: "cls_sector_chien",
      class_id: chien1.id,
      subject_id: subject.id,
      topic_id: topic.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      stem_html: "Câu hỏi riêng của lớp Chiên Con 1?",
      options: [
        { option_key: "A", content_html: "Đúng", is_correct: true },
        { option_key: "B", content_html: "Sai", is_correct: false },
      ],
      submit_immediately: true,
    });

    const qAu = await createQuestion(teacher, {
      department_id: "cls_sector_au",
      class_id: au1.id,
      subject_id: subject.id,
      topic_id: topic.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      stem_html: "Câu hỏi riêng của lớp Ấu 1?",
      options: [
        { option_key: "A", content_html: "Đúng", is_correct: true },
        { option_key: "B", content_html: "Sai", is_correct: false },
      ],
      submit_immediately: true,
    });

    // Filter Question Bank by Ngành Chiên -> only returns qChien
    const byDeptChien = await listQuestionsForActor(admin, {
      department_id: "cls_sector_chien",
    });
    expect(byDeptChien.items.map((i) => i.id)).toEqual([qChien.id]);

    // Approve both questions via QL-01
    const submissions = await approvalsRepo.listSubmissions();
    for (const s of submissions) {
      await reviewSubmission(admin, s.id, { action: "APPROVE" });
    }

    // Attempting to put qAu into a Chiên Con 1 exam MUST be rejected!
    await expect(
      generateExam(admin, {
        title: "Đề Chiên Con 1",
        department_id: "cls_sector_chien",
        class_id: chien1.id,
        subject_id: subject.id,
        selection_mode: "MANUAL",
        selected_question_ids: [qAu.id],
        total_points: 10,
      })
    ).rejects.toThrowError(/không thuộc Lớp\/Môn đã chọn/i);

    // Integrity audit confirms 0 orphan / broken classes
    const integrity = await departmentClassService.auditIntegrity();
    expect(integrity.healthy).toBe(true);
    expect(integrity.orphanClasses).toHaveLength(0);
    expect(integrity.invalidParentClasses).toHaveLength(0);
  });
});

