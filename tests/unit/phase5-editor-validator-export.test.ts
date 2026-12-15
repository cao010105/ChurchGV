import { beforeEach, describe, expect, it } from "vitest";
import { setTableStoreForTests } from "@/lib/db";
import { MemoryTableStore } from "@/lib/db/memory-store";
import { rbacRepo, usersRepo } from "@/lib/db/repositories";
import { approvalsRepo } from "@/lib/db/question-repositories";
import {
  AuthorizationError,
  loadActorContextByEmail,
} from "@/lib/rbac/authorization";
import { createSubject } from "@/lib/services/subject-service";
import { createTopic } from "@/lib/services/curriculum-service";
import { createQuestion } from "@/lib/services/question-service";
import { reviewSubmission } from "@/lib/services/approval-service";
import { generateExam } from "@/lib/services/exam-generator-service";
import { validateExamVersion } from "@/lib/validators/exam-validator";
import { saveExamEditorChanges } from "@/lib/services/exam-editor-service";
import { exportExamDocument } from "@/lib/services/exam-export-service";

async function seedExamFixture() {
  const adminU = await usersRepo.create({
    email: "admin@church.org",
    full_name: "Super Admin",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(adminU.id, ["SUPER_ADMIN"], "system");

  const viewerU = await usersRepo.create({
    email: "viewer@church.org",
    full_name: "Viewer",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(viewerU.id, ["VIEWER"], "system");
  await rbacRepo.setUserScopes(
    viewerU.id,
    [{ scope_type: "ALL", scope_id: "*", can_approve: false }],
    "system"
  );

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
  const viewer = (await loadActorContextByEmail("viewer@church.org"))!;
  const teacher = (await loadActorContextByEmail("gv@church.org"))!;

  const sub = await createSubject(admin, {
    code: "SH_5",
    name: "Sinh hoạt 5",
    content_group: "GENERAL",
    class_ids: ["cls_sector_thieu"],
  });
  const topic = await createTopic(admin, {
    subject_id: sub.id,
    code: "CD_5",
    name: "Chủ đề 5",
    content_group: "GENERAL",
  });

  const q = await createQuestion(teacher, {
    class_id: "cls_sector_thieu",
    subject_id: sub.id,
    topic_id: topic.id,
    question_type: "SINGLE_CHOICE",
    difficulty_level: "REMEMBER",
    stem_html: "Có bao nhiêu Bí tích trong Giáo hội?",
    options: [
      { option_key: "A", content_html: "7 Bí tích", is_correct: true },
      { option_key: "B", content_html: "5 Bí tích", is_correct: false },
    ],
    submit_immediately: true,
  });

  const [subm] = await approvalsRepo.listSubmissions();
  await reviewSubmission(admin, subm.id, { action: "APPROVE" });

  const exam = await generateExam(admin, {
    title: "Kiểm tra 15 phút",
    class_id: "cls_sector_thieu",
    subject_id: sub.id,
    selection_mode: "MANUAL",
    selected_question_ids: [q.id],
    total_points: 10,
    variant_count: 2,
  });

  return { admin, viewer, exam };
}

describe("Phase 5 – Exam Validator, Editor Lock & DOCX/PDF Export", () => {
  beforeEach(() => {
    setTableStoreForTests(new MemoryTableStore({ seed: true }));
  });

  it("detects content errors (empty stem, missing answer, points mismatch) in Exam Validator", async () => {
    const { exam } = await seedExamFixture();
    const ver = exam.versions[0];

    // Valid initially
    const okReport = validateExamVersion(exam, ver, ver.questions);
    expect(okReport.valid).toBe(true);
    expect(okReport.errorCount).toBe(0);

    // Corrupt a question: empty stem + missing answer + wrong points
    const brokenQs = [
      {
        ...ver.questions[0],
        points: 4, // != 10
        snapshot: {
          ...ver.questions[0].snapshot,
          stem_html: "",
          correct_keys: [],
        },
      },
    ];
    const badReport = validateExamVersion(exam, ver, brokenQs);
    expect(badReport.valid).toBe(false);
    expect(badReport.issues.some((i) => i.code === "EMPTY_STEM")).toBe(true);
    expect(badReport.issues.some((i) => i.code === "MISSING_ANSWER")).toBe(true);
    expect(badReport.issues.some((i) => i.code === "TOTAL_POINTS_MISMATCH")).toBe(
      true
    );
  });

  it("saves editor snapshot changes, locks exam version, and blocks edits after locking", async () => {
    const { admin, exam } = await seedExamFixture();
    const ver = exam.versions[0];

    const saved = await saveExamEditorChanges(admin, exam.id, {
      exam_version_id: ver.id,
      header_config: {
        church_name: "Giáo xứ Mẫu",
        exam_title: "Đề kiểm tra đã biên tập",
        class_name: exam.class_name,
        subject_name: exam.subject_name,
        duration_minutes: 15,
        exam_date: "2026-12-20",
        exam_code: ver.exam_code,
        instructions: "Làm bài cẩn thận.",
        show_student_box: true,
      },
      questions: ver.questions.map((q) => ({
        source_question_id: q.source_question_id,
        source_question_version_id: q.source_question_version_id,
        order_index: q.order_index,
        section_title: q.section_title,
        points: q.points,
        snapshot: q.snapshot,
      })),
      lock_version: true,
    });

    expect(saved.validation.valid).toBe(true);
    expect(saved.exam.status).toBe("LOCKED");

    // Further edits on locked version MUST fail
    await expect(
      saveExamEditorChanges(admin, exam.id, {
        exam_version_id: ver.id,
        header_config: {
          church_name: "Giáo xứ Mẫu",
          exam_title: "Cố sửa đề đã khóa",
          class_name: exam.class_name,
          subject_name: exam.subject_name,
          duration_minutes: 15,
          exam_date: "2026-12-20",
          exam_code: ver.exam_code,
          instructions: "",
          show_student_box: true,
        },
        questions: ver.questions.map((q) => ({
          source_question_id: q.source_question_id,
          source_question_version_id: q.source_question_version_id,
          order_index: q.order_index,
          section_title: q.section_title,
          points: q.points,
          snapshot: q.snapshot,
        })),
      })
    ).rejects.toThrowError(/đã được khóa/i);
  });

  it("exports valid DOCX (OOXML PK header) and PDF (%PDF header) and blocks unauthorized Viewer export", async () => {
    const { admin, viewer, exam } = await seedExamFixture();

    // Viewer lacks exams:export -> 403 Forbidden
    await expect(
      exportExamDocument(viewer, {
        examId: exam.id,
        exportType: "EXAM_ONLY",
        format: "DOCX",
      })
    ).rejects.toThrowError(AuthorizationError);

    // DOCX export (Multi-code bundle)
    const docxRes = await exportExamDocument(admin, {
      examId: exam.id,
      exportType: "MULTI_CODE_BUNDLE",
      format: "DOCX",
    });
    expect(docxRes.buffer.subarray(0, 2).toString("utf8")).toBe("PK");
    expect(docxRes.fileName).toMatch(/\.docx$/);

    // PDF export
    const pdfRes = await exportExamDocument(admin, {
      examId: exam.id,
      exportType: "EXAM_WITH_ANSWERS",
      format: "PDF",
    });
    expect(pdfRes.buffer.subarray(0, 5).toString("utf8")).toBe("%PDF-");
    expect(pdfRes.fileName).toMatch(/\.pdf$/);
  });
});

