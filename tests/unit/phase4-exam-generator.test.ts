import { beforeEach, describe, expect, it } from "vitest";
import { setTableStoreForTests } from "@/lib/db";
import { MemoryTableStore } from "@/lib/db/memory-store";
import { rbacRepo, usersRepo } from "@/lib/db/repositories";
import { approvalsRepo } from "@/lib/db/question-repositories";
import { loadActorContextByEmail } from "@/lib/rbac/authorization";
import { createSubject } from "@/lib/services/subject-service";
import { createTopic } from "@/lib/services/curriculum-service";
import { createQuestion, editQuestion } from "@/lib/services/question-service";
import { reviewSubmission } from "@/lib/services/approval-service";
import { createBlueprint } from "@/lib/services/blueprint-service";
import {
  generateExam,
  getExamDetailForActor,
} from "@/lib/services/exam-generator-service";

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

describe("Phase 4 – Exam Generator, Multi-Code Shuffling & Immutable Snapshots", () => {
  beforeEach(() => {
    setTableStoreForTests(new MemoryTableStore({ seed: true }));
  });

  it("blocks unapproved questions in MANUAL mode and reports exact shortfall in AUTO mode", async () => {
    const { admin, teacher } = await seedActors();
    const sub = await createSubject(admin, {
      code: "SH_1",
      name: "Sinh hoạt 1",
      content_group: "GENERAL",
      class_ids: ["cls_sector_thieu"],
    });
    const topic = await createTopic(admin, {
      subject_id: sub.id,
      code: "CD_SH",
      name: "Chủ đề Sinh hoạt",
      content_group: "GENERAL",
    });

    // Create a PENDING (unapproved) question
    const pendingQ = await createQuestion(teacher, {
      class_id: "cls_sector_thieu",
      subject_id: sub.id,
      topic_id: topic.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      stem_html: "Câu hỏi chưa được duyệt?",
      options: [
        { option_key: "A", content_html: "Đáp án đúng", is_correct: true },
        { option_key: "B", content_html: "Đáp án sai", is_correct: false },
      ],
      submit_immediately: true,
    });

    // MANUAL mode MUST reject unapproved question
    await expect(
      generateExam(admin, {
        title: "Đề thi trái phép",
        class_id: "cls_sector_thieu",
        subject_id: sub.id,
        selection_mode: "MANUAL",
        selected_question_ids: [pendingQ.id],
        total_points: 10,
      })
    ).rejects.toThrowError(/chưa được phê duyệt/i);

    // AUTO mode MUST report exact shortfall instead of pulling PENDING question
    const bp = await createBlueprint(admin, {
      code: "MT_SHORT",
      title: "Ma trận thiếu câu",
      class_id: "cls_sector_thieu",
      subject_id: sub.id,
      total_points: 10,
      duration_minutes: 15,
      items: [
        {
          topic_id: topic.id,
          difficulty_level: "REMEMBER",
          question_type: "SINGLE_CHOICE",
          question_count: 2,
          points_per_question: 5,
        },
      ],
    });

    await expect(
      generateExam(admin, {
        title: "Đề tự động thiếu câu",
        class_id: "cls_sector_thieu",
        subject_id: sub.id,
        blueprint_id: bp.id,
        selection_mode: "AUTO",
        total_points: 10,
      })
    ).rejects.toThrowError(/thiếu 2 câu/i);
  });

  it("generates multiple shuffled exam codes (001, 002, 003) with accurate re-mapped answers and immutable snapshots", async () => {
    const { admin, teacher } = await seedActors();
    const sub = await createSubject(admin, {
      code: "SH_2",
      name: "Sinh hoạt 2",
      content_group: "GENERAL",
      class_ids: ["cls_sector_thieu"],
    });
    const topic = await createTopic(admin, {
      subject_id: sub.id,
      code: "CD_BI_TICH",
      name: "Chủ đề Bí tích",
      content_group: "GENERAL",
    });

    // Create & approve 3 distinct questions
    const createdIds: string[] = [];
    for (let i = 1; i <= 3; i++) {
      const q = await createQuestion(teacher, {
        class_id: "cls_sector_thieu",
        subject_id: sub.id,
        topic_id: topic.id,
        question_type: "SINGLE_CHOICE",
        difficulty_level: "REMEMBER",
        stem_html: `Câu hỏi gốc số ${i}: Đáp án đúng là ĐÚNG_${i}?`,
        options: [
          { option_key: "A", content_html: `SAI_${i}_1`, is_correct: false },
          { option_key: "B", content_html: `ĐÚNG_${i}`, is_correct: true },
          { option_key: "C", content_html: `SAI_${i}_2`, is_correct: false },
          { option_key: "D", content_html: `SAI_${i}_3`, is_correct: false },
        ],
        submit_immediately: true,
      });
      createdIds.push(q.id);
    }

    const submissions = await approvalsRepo.listSubmissions();
    for (const s of submissions) {
      await reviewSubmission(admin, s.id, { action: "APPROVE" });
    }

    const bp = await createBlueprint(admin, {
      code: "MT_OK",
      title: "Ma trận chuẩn 3 câu",
      class_id: "cls_sector_thieu",
      subject_id: sub.id,
      total_points: 9,
      duration_minutes: 30,
      items: [
        {
          topic_id: topic.id,
          difficulty_level: "REMEMBER",
          question_type: "SINGLE_CHOICE",
          question_count: 3,
          points_per_question: 3,
        },
      ],
    });

    // Generate HYBRID exam with 3 variant codes (001, 002, 003)
    const exam = await generateExam(admin, {
      title: "Kiểm tra Giữa kỳ 1",
      class_id: "cls_sector_thieu",
      subject_id: sub.id,
      blueprint_id: bp.id,
      selection_mode: "HYBRID",
      selected_question_ids: [createdIds[0]],
      total_points: 9,
      duration_minutes: 30,
      variant_count: 3,
      shuffle_questions: true,
      shuffle_options: true,
    });

    expect(exam.versions).toHaveLength(3);
    expect(exam.versions.map((v) => v.exam_code)).toEqual(["001", "002", "003"]);
    expect(exam.total_points).toBe(9);

    // Verify EVERY variant has 3 questions and every correct_key points to the exact "ĐÚNG_*" text!
    for (const ver of exam.versions) {
      expect(ver.questions).toHaveLength(3);
      for (const eq of ver.questions) {
        expect(eq.snapshot.correct_keys).toHaveLength(1);
        const key = eq.snapshot.correct_keys[0];
        const matchedOpt = eq.snapshot.options.find((o) => o.option_key === key);
        expect(matchedOpt).toBeDefined();
        expect(matchedOpt!.is_correct).toBe(true);
        expect(matchedOpt!.content_html).toMatch(/^ĐÚNG_/);
      }
    }

    // Hard Invariant INV-05: Edit question #1 in Question Bank AFTER exam generation
    await editQuestion(teacher, createdIds[0], {
      class_id: "cls_sector_thieu",
      subject_id: sub.id,
      topic_id: topic.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      stem_html: "NỘI DUNG ĐÃ BỊ SỬA SAU KHI TẠO ĐỀ",
      options: [
        { option_key: "A", content_html: "Mới 1", is_correct: true },
        { option_key: "B", content_html: "Mới 2", is_correct: false },
      ],
    });

    // Saved exam snapshot MUST remain completely unchanged!
    const reloaded = await getExamDetailForActor(admin, exam.id);
    const q1InExam = reloaded.versions[0].questions.find(
      (q) => q.source_question_id === createdIds[0]
    );
    expect(q1InExam?.snapshot.stem_html).toContain("Câu hỏi gốc số 1");
    expect(q1InExam?.snapshot.stem_html).not.toContain("ĐÃ BỊ SỬA");
  });
});

