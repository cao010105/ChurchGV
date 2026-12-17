import { beforeEach, describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { getTableStore, setTableStoreForTests } from "@/lib/db";
import { MemoryTableStore } from "@/lib/db/memory-store";
import { curriculumRepo } from "@/lib/db/curriculum-repositories";
import { approvalsRepo, questionsRepo } from "@/lib/db/question-repositories";
import { classesRepo, rbacRepo, usersRepo } from "@/lib/db/repositories";
import { loadActorContextByEmail } from "@/lib/rbac/authorization";
import { reviewSubmission } from "@/lib/services/approval-service";
import {
  commitBulkImportRows,
  parseExcelOrCsvBuffer,
  validateImportRows,
} from "@/lib/services/bulk-import-service";
import { createClass } from "@/lib/services/class-service";
import {
  ExamGeneratorService,
  getExamDetailForActor,
} from "@/lib/services/exam-generator-service";
import {
  createQuestion,
  editQuestion,
  getQuestionDetailForActor,
  listQuestionsForActor,
} from "@/lib/services/question-service";
import { createSubject } from "@/lib/services/subject-service";
import {
  excelTemplateService,
  TEMPLATE_SHEET_NAMES,
} from "@/modules/imports/application/excel-template-service";
import {
  auditLegacyQuestionsMigration,
  buildLessonCode,
} from "@/modules/questions/application/question-lesson-service";

async function seedWorld() {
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
  const teacher = (await loadActorContextByEmail("teacher@church.org"))!;

  // Seeded departments: cls_sector_chien (CHIEN), cls_sector_au (AU)
  const clsChien1 = await createClass(admin, {
    code: "CHIEN_CON_1",
    name: "Chiên Con 1",
    node_type: "CLASS",
    parent_id: "cls_sector_chien",
    sort_order: 1,
    status: "ACTIVE",
  });
  const clsAu1 = await createClass(admin, {
    code: "AU_1",
    name: "Ấu 1",
    node_type: "CLASS",
    parent_id: "cls_sector_au",
    sort_order: 2,
    status: "ACTIVE",
  });

  const subject = await createSubject(admin, {
    code: "GL_CHUNG",
    name: "Giáo lý Tổng quát",
    content_group: "GENERAL",
    class_ids: [clsChien1.id, clsAu1.id],
  });

  const lesson1 = await curriculumRepo.createLesson({
    subject_id: subject.id,
    class_id: clsChien1.id,
    school_year_id: "",
    chapter_name: "Chương 1",
    lesson_number: 1,
    title: "Thiên Chúa Tạo Dựng",
    key_points: "",
    scripture_refs: "St 1",
    characters: "",
    events: "",
    objectives: "",
    created_by: admin.user.id,
  });
  const lesson2 = await curriculumRepo.createLesson({
    subject_id: subject.id,
    class_id: clsChien1.id,
    school_year_id: "",
    chapter_name: "Chương 1",
    lesson_number: 2,
    title: "Chúa Giêsu Là Bạn Của Em",
    key_points: "",
    scripture_refs: "Ga 15",
    characters: "",
    events: "",
    objectives: "",
    created_by: admin.user.id,
  });
  const lesson3 = await curriculumRepo.createLesson({
    subject_id: subject.id,
    class_id: clsChien1.id,
    school_year_id: "",
    chapter_name: "Chương 2",
    lesson_number: 3,
    title: "Cầu Nguyện Hằng Ngày",
    key_points: "",
    scripture_refs: "Mt 6",
    characters: "",
    events: "",
    objectives: "",
    created_by: admin.user.id,
  });
  const inactiveLesson = await curriculumRepo.createLesson({
    subject_id: subject.id,
    class_id: clsChien1.id,
    school_year_id: "",
    chapter_name: "Chương 9",
    lesson_number: 99,
    title: "Bài Đã Ngưng",
    key_points: "",
    scripture_refs: "",
    characters: "",
    events: "",
    objectives: "",
    created_by: admin.user.id,
  });
  await getTableStore().updateById("Lessons", inactiveLesson.id, {
    status: "INACTIVE",
  });
  const lessonOtherClass = await curriculumRepo.createLesson({
    subject_id: subject.id,
    class_id: clsAu1.id,
    school_year_id: "",
    chapter_name: "Chương 1",
    lesson_number: 1,
    title: "Bài 1 Lớp Ấu",
    key_points: "",
    scripture_refs: "",
    characters: "",
    events: "",
    objectives: "",
    created_by: admin.user.id,
  });

  return {
    admin,
    senior,
    teacher,
    clsChien1,
    clsAu1,
    subject,
    lesson1,
    lesson2,
    lesson3,
    inactiveLesson,
    lessonOtherClass,
  };
}

function makeMcqInput(
  classId: string,
  subjectId: string,
  stem: string,
  lessonIds: string[],
  departmentId = "cls_sector_chien"
) {
  return {
    department_id: departmentId,
    class_id: classId,
    subject_id: subjectId,
    lesson_id: lessonIds[0] ?? "",
    lesson_ids: lessonIds,
    require_lessons: true,
    question_type: "SINGLE_CHOICE" as const,
    difficulty_level: "REMEMBER" as const,
    stem_html: stem,
    options: [
      { option_key: "A", content_html: "Phương án A", is_correct: true },
      { option_key: "B", content_html: "Phương án B", is_correct: false },
    ],
    suggested_points: 1,
    submit_immediately: true,
  };
}

describe("Upgrade: Hierarchy Ngành -> Lớp -> Bài học, 6-Sheet Excel Import & Lesson-Scoped Exam", () => {
  beforeEach(() => {
    setTableStoreForTests(new MemoryTableStore({ seed: true }));
  });

  it("enforces mandatory lessons, rejects wrong-class/inactive lessons, and persists many-to-many QuestionLessons", async () => {
    const { teacher, clsChien1, subject, lesson1, lesson2, inactiveLesson, lessonOtherClass } =
      await seedWorld();

    // 1. Missing lessons when require_lessons=true -> REJECTED
    await expect(
      createQuestion(teacher, makeMcqInput(clsChien1.id, subject.id, "Câu không có bài học?", []))
    ).rejects.toThrow(/Bài học/i);

    // 2. Lesson from another class -> REJECTED
    await expect(
      createQuestion(
        teacher,
        makeMcqInput(clsChien1.id, subject.id, "Câu sai lớp bài học?", [lessonOtherClass.id])
      )
    ).rejects.toThrow(/không thuộc lớp/i);

    // 3. Inactive lesson -> REJECTED
    await expect(
      createQuestion(
        teacher,
        makeMcqInput(clsChien1.id, subject.id, "Câu bài học đã ngưng?", [inactiveLesson.id])
      )
    ).rejects.toThrow(/tạm ngưng/i);

    // 4. Multi-lesson question (Bài 1 + Bài 2) -> SUCCEEDS & filterable by either lesson
    const multiQ = await createQuestion(
      teacher,
      makeMcqInput(clsChien1.id, subject.id, "Câu liên kết cả Bài 1 và Bài 2?", [
        lesson1.id,
        lesson2.id,
      ])
    );

    const detail = await getQuestionDetailForActor(teacher, multiQ.id);
    expect(detail.lesson_ids).toEqual([lesson1.id, lesson2.id]);
    expect(detail.lesson_names).toHaveLength(2);
    expect(detail.department_name).toContain("Chiên");

    const listByLesson1 = await listQuestionsForActor(teacher, {
      class_id: clsChien1.id,
      lesson_id: lesson1.id,
    });
    const listByLesson2 = await listQuestionsForActor(teacher, {
      class_id: clsChien1.id,
      lesson_id: lesson2.id,
    });
    expect(listByLesson1.items.map((x) => x.id)).toContain(multiQ.id);
    expect(listByLesson2.items.map((x) => x.id)).toContain(multiQ.id);
  });

  it("generates dynamic 6-sheet Excel template from real DB data & validates multi-lesson, errors, idempotency, and PENDING-only import", async () => {
    const { teacher, clsChien1, clsAu1, subject, lesson1, lesson2, lessonOtherClass } =
      await seedWorld();

    // 1. Dynamic 6-sheet template
    const tplBuf = await excelTemplateService.generateDynamicTemplateBuffer();
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(tplBuf as unknown as ArrayBuffer);
    expect(wb.worksheets.map((s) => s.name)).toEqual([...TEMPLATE_SHEET_NAMES]);

    // Parse template sample row
    const parsedSample = await parseExcelOrCsvBuffer(tplBuf, "MAU_NHAP_CAU_HOI_HANG_LOAT.xlsx");
    expect(parsedSample.length).toBeGreaterThanOrEqual(1);
    expect(parsedSample[0].format).toBe("V2_HIERARCHICAL");

    const codeL1 = buildLessonCode(clsChien1.code, lesson1.lesson_number);
    const codeL2 = buildLessonCode(clsChien1.code, lesson2.lesson_number);
    const codeOther = buildLessonCode(clsAu1.code, lessonOtherClass.lesson_number);

    // 2. Validate mixed batch: valid single, valid multi-lesson (';'), wrong department/class, wrong lesson class, empty lesson, invalid points
    const testRows = [
      {
        ...parsedSample[0],
        rowNumber: 2,
        department_code: "CHIEN",
        class_code: "CHIEN_CON_1",
        subject_code: subject.code,
        lesson_codes: `${codeL1};${codeL2}`,
        stem_html: "Câu hỏi nhập Excel liên kết 2 bài học?",
      },
      {
        ...parsedSample[0],
        rowNumber: 3,
        department_code: "AU", // Mismatch: CHIEN_CON_1 belongs to CHIEN
        class_code: "CHIEN_CON_1",
        subject_code: subject.code,
        lesson_codes: codeL1,
        stem_html: "Câu hỏi sai ngành?",
      },
      {
        ...parsedSample[0],
        rowNumber: 4,
        department_code: "CHIEN",
        class_code: "CHIEN_CON_1",
        subject_code: subject.code,
        lesson_codes: codeOther, // Lesson belongs to AU_1
        stem_html: "Câu hỏi sai lớp của bài học?",
      },
      {
        ...parsedSample[0],
        rowNumber: 5,
        department_code: "CHIEN",
        class_code: "CHIEN_CON_1",
        subject_code: subject.code,
        lesson_codes: "", // Missing lesson
        stem_html: "Câu hỏi thiếu mã bài học?",
      },
      {
        ...parsedSample[0],
        rowNumber: 6,
        department_code: "CHIEN",
        class_code: "CHIEN_CON_1",
        subject_code: subject.code,
        lesson_codes: codeL1,
        suggested_points: "0", // Invalid points
        stem_html: "Câu hỏi điểm bằng 0?",
      },
    ];

    const validated = await validateImportRows(teacher, testRows, { requireLessons: true });
    expect(validated[0].valid).toBe(true);
    expect(validated[0].resolved?.lesson_ids).toEqual([lesson1.id, lesson2.id]);
    expect(validated[1].valid).toBe(false);
    expect(validated[2].valid).toBe(false);
    expect(validated[3].valid).toBe(false);
    expect(validated[4].valid).toBe(false);

    // Error report Excel generation
    const errBuf = await excelTemplateService.generateErrorReportBuffer(
      validated
        .filter((r) => !r.valid)
        .map((r) => ({
          rowNumber: r.rowNumber,
          ma_nganh: r.raw.department_code ?? "",
          ma_lop: r.raw.class_code,
          ma_mon_hoc: r.raw.subject_code,
          ma_bai_hoc: r.raw.lesson_codes ?? "",
          loai_cau_hoi: r.raw.question_type,
          muc_do: r.raw.difficulty_level,
          noi_dung_cau_hoi: r.raw.stem_html,
          dap_an_dung: r.raw.correct_answer,
          errors: r.errors,
        }))
    );
    expect(errBuf.subarray(0, 2).toString("utf8")).toBe("PK");

    // ALL_OR_NOTHING rejects batch with invalid rows
    await expect(
      commitBulkImportRows(teacher, testRows, {
        submitToApproval: true,
        skipDuplicates: true,
        mode: "ALL_OR_NOTHING",
        requireLessons: true,
      })
    ).rejects.toThrow(/dòng lỗi/i);

    // VALID_ONLY imports only valid row as PENDING (NEVER APPROVED) + records idempotency
    const res = await commitBulkImportRows(teacher, testRows, {
      submitToApproval: true,
      skipDuplicates: true,
      mode: "VALID_ONLY",
      idempotencyKey: "idem_test_batch_1",
      requireLessons: true,
    });
    expect(res.importedCount).toBe(1);
    expect(res.skippedCount).toBe(4);

    const importedDetail = await getQuestionDetailForActor(teacher, res.createdIds[0]);
    expect(importedDetail.status).toBe("PENDING");
    expect(importedDetail.lesson_ids).toEqual([lesson1.id, lesson2.id]);
    expect(await questionsRepo.listApprovedQuestions()).toHaveLength(0);

    // Anti-double-submit with same idempotencyKey -> REJECTED
    await expect(
      commitBulkImportRows(teacher, testRows, {
        submitToApproval: true,
        skipDuplicates: true,
        mode: "VALID_ONLY",
        idempotencyKey: "idem_test_batch_1",
        requireLessons: true,
      })
    ).rejects.toThrow(/đã được xử lý/i);
  });

  it("strictly scopes exam generation to selected lessons (Bài 1=10, Bài 2=15, Bài 3=20) with ZERO fallback and preserves immutable snapshots", async () => {
    const { admin, senior, teacher, clsChien1, subject, lesson1, lesson2, lesson3 } =
      await seedWorld();

    // Helper to create & approve N questions for given lessonIds
    const createdByLesson = {
      l1: [] as string[],
      l2: [] as string[],
      l3: [] as string[],
    };

    async function seedApproved(count: number, lessonIds: string[], prefix: string) {
      const ids: string[] = [];
      for (let i = 1; i <= count; i++) {
        const q = await createQuestion(
          teacher,
          makeMcqInput(clsChien1.id, subject.id, `${prefix} - Câu số ${i}?`, lessonIds)
        );
        const subs = await approvalsRepo.listSubmissions();
        const sub = subs.find((s) => s.question_id === q.id)!;
        await reviewSubmission(senior, sub.id, { action: "APPROVE" });
        ids.push(q.id);
      }
      return ids;
    }

    createdByLesson.l1 = await seedApproved(10, [lesson1.id], "BÀI_1");
    createdByLesson.l2 = await seedApproved(15, [lesson2.id], "BÀI_2");
    createdByLesson.l3 = await seedApproved(20, [lesson3.id], "BÀI_3");

    // Also add 1 legacy question with NO lesson assigned
    const legacyQ = await createQuestion(teacher, {
      department_id: "cls_sector_chien",
      class_id: clsChien1.id,
      subject_id: subject.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      stem_html: "Câu hỏi cũ chưa gắn bài học?",
      options: [
        { option_key: "A", content_html: "Đúng", is_correct: true },
        { option_key: "B", content_html: "Sai", is_correct: false },
      ],
      submit_immediately: true,
    });
    const legacySub = (await approvalsRepo.listSubmissions()).find(
      (s) => s.question_id === legacyQ.id
    )!;
    await reviewSubmission(senior, legacySub.id, { action: "APPROVE" });

    // Audit legacy migration non-destructively
    const migrationAudit = await auditLegacyQuestionsMigration();
    expect(migrationAudit.okCount).toBe(45);
    expect(migrationAudit.needsLessonAssignmentCount).toBe(1);

    // Scenario A: Select Bài 1 + Bài 2, request 20 random questions -> 20 unique questions, 0 from Bài 3 & 0 legacy!
    const examService = new ExamGeneratorService();
    const exam12 = await examService.generate(admin, {
      title: "Kiểm tra Bài 1 & 2",
      department_id: "cls_sector_chien",
      class_id: clsChien1.id,
      subject_id: subject.id,
      selected_lesson_ids: [lesson1.id, lesson2.id],
      require_lessons: true,
      selection_mode: "AUTO",
      question_count: 20,
      total_points: 10,
      duration_minutes: 45,
      variant_count: 2,
    });

    expect(exam12.versions).toHaveLength(2);
    const v1Questions = exam12.versions[0].questions;
    expect(v1Questions).toHaveLength(20);

    const l3Set = new Set(createdByLesson.l3);
    const pickedIds = new Set<string>();
    for (const eq of v1Questions) {
      expect(l3Set.has(eq.source_question_id)).toBe(false);
      expect(eq.source_question_id).not.toBe(legacyQ.id);
      expect(pickedIds.has(eq.source_question_id)).toBe(false);
      pickedIds.add(eq.source_question_id);
      expect(eq.snapshot.source_lesson_ids?.length).toBeGreaterThanOrEqual(1);
    }

    // Scenario B: Select ONLY Bài 1 (10 available), request 15 -> MUST FAIL (shortage 5), ZERO fallback to Bài 2/3!
    await expect(
      examService.generate(admin, {
        title: "Kiểm tra riêng Bài 1",
        department_id: "cls_sector_chien",
        class_id: clsChien1.id,
        subject_id: subject.id,
        selected_lesson_ids: [lesson1.id],
        require_lessons: true,
        selection_mode: "AUTO",
        question_count: 15,
        total_points: 10,
      })
    ).rejects.toThrow(/thiếu 5 câu/i);

    // Scenario C: Snapshot immutability after editing a source question
    const targetQId = v1Questions[0].source_question_id;
    const frozenStemBefore = v1Questions[0].snapshot.stem_html;
    await editQuestion(
      teacher,
      targetQId,
      makeMcqInput(clsChien1.id, subject.id, "Nội dung đã chỉnh sửa sau khi tạo đề?", [
        lesson1.id,
      ])
    );
    const reloadedExam = await getExamDetailForActor(admin, exam12.id);
    expect(reloadedExam.versions[0].questions[0].snapshot.stem_html).toBe(
      frozenStemBefore
    );
  });
});

