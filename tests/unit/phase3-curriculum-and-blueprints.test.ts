import { beforeEach, describe, expect, it } from "vitest";
import { setTableStoreForTests } from "@/lib/db";
import { MemoryTableStore } from "@/lib/db/memory-store";
import { rbacRepo, usersRepo } from "@/lib/db/repositories";
import { approvalsRepo } from "@/lib/db/question-repositories";
import { loadActorContextByEmail } from "@/lib/rbac/authorization";
import { createSubject } from "@/lib/services/subject-service";
import {
  createLesson,
  createSchoolYear,
  createTerm,
  createTopic,
  createYearTermsPair,
  deleteLesson,
  deleteTopic,
  getCurriculumData,
  updateLesson,
  updateTopic,
} from "@/lib/services/curriculum-service";
import { createQuestion } from "@/lib/services/question-service";
import { reviewSubmission } from "@/lib/services/approval-service";
import {
  confirmBlueprint,
  createBlueprint,
  deleteBlueprint,
  listBlueprintsWithDetails,
  updateBlueprint,
  validateBlueprintById,
} from "@/lib/services/blueprint-service";

async function seedActors() {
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

  return {
    admin: (await loadActorContextByEmail("admin@church.org"))!,
    teacher: (await loadActorContextByEmail("gv@church.org"))!,
  };
}

describe("Phase 3 – Curriculum, Outlines & Exam Matrix Validation", () => {
  beforeEach(() => {
    setTableStoreForTests(new MemoryTableStore({ seed: true }));
  });

  it("manages SchoolYears, Terms, Lessons, Topics and blocks blueprint confirmation when APPROVED questions are insufficient", async () => {
    const { admin, teacher } = await seedActors();

    const year = await createSchoolYear(admin, {
      code: "2026-2027",
      name: "Năm học 2026 - 2027",
      start_date: "2026-09-01",
      end_date: "2027-05-31",
      is_current: true,
    });
    const term = await createTerm(admin, {
      school_year_id: year.id,
      name: "Học kỳ 1",
      start_date: "2026-09-01",
      end_date: "2027-01-15",
    });
    expect(term.school_year_id).toBe(year.id);

    const sub = await createSubject(admin, {
      code: "SH_THIEU",
      name: "Sinh hoạt Thiếu Nhi",
      content_group: "GENERAL",
      class_ids: ["cls_sector_thieu"],
    });

    const lesson = await createLesson(admin, {
      class_id: "cls_sector_thieu",
      subject_id: sub.id,
      lesson_number: 1,
      title: "Bài 1: Khẩu hiệu ngành Thiếu",
      scripture_refs: "Mt 5,13-16",
      key_points: "Hy sinh và phục vụ",
    });
    const topic = await createTopic(admin, {
      subject_id: sub.id,
      lesson_id: lesson.id,
      code: "CD_KHAU_HIEU",
      name: "Chủ đề Khẩu hiệu",
      content_group: "GENERAL",
      memorize_points: "Thiếu nhi Hy sinh",
    });

    // Create 1 PENDING question (NOT approved)
    await createQuestion(teacher, {
      class_id: "cls_sector_thieu",
      subject_id: sub.id,
      lesson_id: lesson.id,
      topic_id: topic.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      stem_html: "Khẩu hiệu ngành Thiếu là gì?",
      options: [
        { option_key: "A", content_html: "Hy sinh", is_correct: true },
        { option_key: "B", content_html: "Cầu nguyện", is_correct: false },
      ],
      submit_immediately: true,
    });

    // Create blueprint needing 1 REMEMBER question worth 10 points
    const bp = await createBlueprint(admin, {
      code: "MT_01",
      title: "Ma trận Kiểm tra 15p",
      class_id: "cls_sector_thieu",
      subject_id: sub.id,
      exam_type: "QUIZ_15",
      total_points: 10,
      duration_minutes: 15,
      items: [
        {
          topic_id: topic.id,
          difficulty_level: "REMEMBER",
          question_type: "SINGLE_CHOICE",
          question_count: 1,
          points_per_question: 10,
        },
      ],
    });

    // PENDING question MUST NOT count toward matrix availability!
    expect(bp.validation.valid).toBe(false);
    expect(bp.validation.cells[0].availableApproved).toBe(0);
    expect(bp.validation.cells[0].missing).toBe(1);

    await expect(confirmBlueprint(admin, bp.id)).rejects.toThrowError(
      /Không thể xác nhận ma trận/i
    );

    // Approve the question via QL-01
    const [subm] = await approvalsRepo.listSubmissions();
    await reviewSubmission(admin, subm.id, { action: "APPROVE" });

    // Re-validate and confirm -> now succeeds!
    const recheck = await validateBlueprintById(admin, bp.id);
    expect(recheck.valid).toBe(true);
    expect(recheck.cells[0].availableApproved).toBe(1);
    expect(recheck.difficultyRatios.REMEMBER.percent).toBe(100);

    const confirmed = await confirmBlueprint(admin, bp.id);
    expect(confirmed.blueprint.status).toBe("VALIDATED");
  });

  it("rejects blueprint with mismatched total points", async () => {
    const { admin } = await seedActors();
    const sub = await createSubject(admin, {
      code: "GL_1",
      name: "Giáo lý 1",
      content_group: "GENERAL",
      class_ids: ["cls_sector_au"],
    });
    const topic = await createTopic(admin, {
      subject_id: sub.id,
      code: "CD_1",
      name: "Chủ đề 1",
      content_group: "GENERAL",
    });

    const bp = await createBlueprint(admin, {
      code: "MT_BAD_PTS",
      title: "Ma trận lệch điểm",
      class_id: "cls_sector_au",
      subject_id: sub.id,
      total_points: 10,
      duration_minutes: 45,
      items: [
        {
          topic_id: topic.id,
          difficulty_level: "REMEMBER",
          question_type: "ANY",
          question_count: 3,
          points_per_question: 2, // 6 != 10
        },
      ],
    });

    expect(bp.validation.valid).toBe(false);
    expect(
      bp.validation.errors.some((e) => e.includes("không khớp tổng điểm"))
    ).toBe(true);
  });

  it("supports updating and deleting an unused blueprint", async () => {
    const { admin } = await seedActors();
    const sub = await createSubject(admin, {
      code: "GL_DEL",
      name: "Giáo lý xóa thử",
      content_group: "GENERAL",
      class_ids: ["cls_sector_au"],
    });
    const topic = await createTopic(admin, {
      subject_id: sub.id,
      code: "CD_DEL",
      name: "Chủ đề xóa thử",
      content_group: "GENERAL",
    });

    const bp = await createBlueprint(admin, {
      code: "MT_DEL_01",
      title: "Ma trận nháp ban đầu",
      class_id: "cls_sector_au",
      subject_id: sub.id,
      total_points: 10,
      duration_minutes: 45,
      items: [
        {
          topic_id: topic.id,
          difficulty_level: "REMEMBER",
          question_type: "ANY",
          question_count: 5,
          points_per_question: 2,
        },
      ],
    });

    const updated = await updateBlueprint(admin, bp.id, {
      code: "MT_DEL_01",
      title: "Ma trận đã chỉnh sửa",
      class_id: "cls_sector_au",
      subject_id: sub.id,
      total_points: 10,
      duration_minutes: 30,
      items: [
        {
          topic_id: topic.id,
          difficulty_level: "REMEMBER",
          question_type: "ANY",
          question_count: 2,
          points_per_question: 5,
        },
      ],
    });
    expect(updated.title).toBe("Ma trận đã chỉnh sửa");
    expect(updated.duration_minutes).toBe(30);
    expect(updated.items[0].question_count).toBe(2);

    await deleteBlueprint(admin, bp.id);
    const remaining = await listBlueprintsWithDetails(admin);
    expect(remaining.some((b) => b.id === bp.id)).toBe(false);
  });

  it("auto-creates consecutive Term 2 after Term 1 and supports editing/deleting lessons and topics", async () => {
    const { admin } = await seedActors();
    const year = await createSchoolYear(admin, {
      code: "2027-2028",
      name: "Năm học 2027 - 2028",
      start_date: "2027-09-01",
      end_date: "2028-05-31",
      is_current: true,
    });

    const pair = await createYearTermsPair(admin, {
      school_year_id: year.id,
      term1_start_date: "2027-09-01",
      term1_end_date: "2028-01-15",
    });
    expect(pair.term1.start_date).toBe("2027-09-01");
    expect(pair.term1.end_date).toBe("2028-01-15");
    expect(pair.term2.start_date).toBe("2028-01-16");
    expect(pair.term2.end_date).toBe("2028-05-31");

    const sub = await createSubject(admin, {
      code: "GL_EDIT",
      name: "Giáo lý Sửa Xóa",
      content_group: "DOCTRINE",
      class_ids: ["cls_sector_au"],
    });
    const lesson = await createLesson(admin, {
      class_id: "cls_sector_au",
      subject_id: sub.id,
      lesson_number: 1,
      title: "Bài cũ",
    });
    const updatedLesson = await updateLesson(admin, lesson.id, {
      class_id: "cls_sector_au",
      subject_id: sub.id,
      lesson_number: 2,
      title: "Bài đã sửa",
    });
    expect(updatedLesson.title).toBe("Bài đã sửa");
    expect(updatedLesson.lesson_number).toBe(2);

    const topic = await createTopic(admin, {
      subject_id: sub.id,
      lesson_id: lesson.id,
      code: "CD_EDIT",
      name: "Chủ đề cũ",
      content_group: "DOCTRINE",
    });
    const updatedTopic = await updateTopic(admin, topic.id, {
      subject_id: sub.id,
      lesson_id: lesson.id,
      code: "CD_EDIT",
      name: "Chủ đề đã sửa",
      content_group: "BIBLE",
    });
    expect(updatedTopic.name).toBe("Chủ đề đã sửa");

    // Deleting lesson while topic still references it must be blocked
    await expect(deleteLesson(admin, lesson.id)).rejects.toThrowError(
      /chủ đề gắn kèm/i
    );

    // Delete topic first, then lesson succeeds
    await deleteTopic(admin, topic.id);
    await deleteLesson(admin, lesson.id);

    const data = await getCurriculumData(admin);
    expect(data.topics.some((t) => t.id === topic.id)).toBe(false);
    expect(data.lessons.some((l) => l.id === lesson.id)).toBe(false);
  });
});

