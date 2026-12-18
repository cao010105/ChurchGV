/**
 * Seed 1 School Year, 2 consecutive Terms, 5 Lessons & 5 Topics (1-to-1)
 * directly into the configured Google Sheets database (idempotent, non-destructive).
 * Usage: npx tsx scripts/seed-curriculum-sample.ts
 */
import fs from "fs";
import path from "path";
import { FIXED_SYSTEM_SUBJECTS } from "../src/lib/constants/subjects";
import { GoogleSheetsStore } from "../src/lib/db/sheets-store";
import { createId, nowIso } from "../src/lib/utils";

for (const file of [".env.local", ".env"]) {
  const fullPath = path.join(process.cwd(), file);
  if (fs.existsSync(fullPath) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(fullPath);
  }
}

async function main() {
  const spreadsheetId = process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
  const serviceEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;

  if (!spreadsheetId || !serviceEmail || !privateKey) {
    throw new Error(
      "Thiếu cấu hình GOOGLE_SHEETS_SPREADSHEET_ID / GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY trong .env.local"
    );
  }

  const store = new GoogleSheetsStore({
    spreadsheetId,
    serviceAccountEmail: serviceEmail,
    privateKey,
  });

  const ts = nowIso();
  const actorId = "system_seed";

  // 1. Ensure 2 fixed subjects exist in Subjects tab
  const existingSubjects = await store.getAll("Subjects");
  const subByCode = new Map(
    existingSubjects.map((s) => [(s.code ?? "").toUpperCase(), s])
  );
  for (const fixed of FIXED_SYSTEM_SUBJECTS) {
    if (!subByCode.has(fixed.code)) {
      await store.insert("Subjects", { ...fixed });
      console.log(`[SUBJECT] Đã thêm môn cố định: ${fixed.name} (${fixed.code})`);
    }
  }

  // 2. Find an active CLASS from Google Sheets
  const allClasses = await store.getAll("Classes");
  const targetClass =
    allClasses.find((c) => c.node_type === "CLASS" && c.status === "ACTIVE") ??
    allClasses.find((c) => c.status === "ACTIVE");

  if (!targetClass) {
    throw new Error("Không tìm thấy Lớp học nào đang hoạt động trong Google Sheets.");
  }
  console.log(`[CLASS] Áp dụng cho lớp: ${targetClass.name} (${targetClass.code})`);

  // 3. Create 1 School Year (idempotent by code)
  const existingYears = await store.getAll("SchoolYears");
  let year = existingYears.find((y) => y.code === "NH_2026_2027");
  if (!year) {
    year = await store.insert("SchoolYears", {
      id: createId("syr"),
      code: "NH_2026_2027",
      name: "Năm học Giáo lý 2026 - 2027",
      start_date: "2026-09-01",
      end_date: "2027-05-31",
      is_current: "true",
      status: "ACTIVE",
      created_at: ts,
      updated_at: ts,
      created_by: actorId,
    });
    console.log(`[SCHOOL YEAR] Đã tạo: ${year.name} (2026-09-01 -> 2027-05-31)`);
  } else {
    console.log(`[SCHOOL YEAR] Đã tồn tại: ${year.name}`);
  }

  // 4. Create 2 consecutive Terms for that School Year
  const existingTerms = await store.getAll("Terms");
  const termsToSeed = [
    { name: "Học kỳ 1", start_date: "2026-09-01", end_date: "2027-01-15" },
    { name: "Học kỳ 2", start_date: "2027-01-16", end_date: "2027-05-31" },
  ];
  for (const t of termsToSeed) {
    const found = existingTerms.find(
      (et) => et.school_year_id === year!.id && et.name === t.name
    );
    if (!found) {
      await store.insert("Terms", {
        id: createId("trm"),
        school_year_id: year.id,
        name: t.name,
        start_date: t.start_date,
        end_date: t.end_date,
        teacher_assignments_json: "[]",
        status: "ACTIVE",
        created_at: ts,
        updated_at: ts,
        created_by: actorId,
      });
      console.log(`[TERM] Đã tạo: ${t.name} (${t.start_date} -> ${t.end_date})`);
    } else {
      console.log(`[TERM] Đã tồn tại: ${t.name}`);
    }
  }

  // 5. Create 5 Lessons & 5 Topics (1-to-1)
  const existingLessons = await store.getAll("Lessons");
  const existingTopics = await store.getAll("Topics");

  const samplePairs = [
    {
      lesson_number: 1,
      chapter_name: "Phần I: Tuyên Xưng Đức Tin",
      title: "Thiên Chúa Tạo Dựng Muôn Loài",
      subject_id: "sub_giao_ly",
      content_group: "DOCTRINE",
      scripture_refs: "St 1,1-31",
      topic_code: "CD_GL_01",
      topic_name: "Thiên Chúa Tạo Dựng",
    },
    {
      lesson_number: 2,
      chapter_name: "Phần I: Tuyên Xưng Đức Tin",
      title: "Mầu Nhiệm Một Chúa Ba Ngôi",
      subject_id: "sub_giao_ly",
      content_group: "DOCTRINE",
      scripture_refs: "Mt 28,19",
      topic_code: "CD_GL_02",
      topic_name: "Mầu Nhiệm Một Chúa Ba Ngôi",
    },
    {
      lesson_number: 3,
      chapter_name: "Phần II: Cử Hành Mầu Nhiệm Kitô Giáo",
      title: "Bảy Bí Tích Trong Hội Thánh",
      subject_id: "sub_giao_ly",
      content_group: "DOCTRINE",
      scripture_refs: "Ga 6,51-58",
      topic_code: "CD_GL_03",
      topic_name: "Bảy Bí Tích Trong Hội Thánh",
    },
    {
      lesson_number: 4,
      chapter_name: "Phần III: Lời Chúa Tân Ước",
      title: "Tin Mừng Theo Thánh Matthêu",
      subject_id: "sub_kinh_thanh",
      content_group: "BIBLE",
      scripture_refs: "Mt 5,1-12",
      topic_code: "CD_KT_01",
      topic_name: "Tin Mừng Theo Thánh Matthêu",
    },
    {
      lesson_number: 5,
      chapter_name: "Phần III: Lời Chúa Tân Ước",
      title: "Các Dụ Ngôn Nước Trời",
      subject_id: "sub_kinh_thanh",
      content_group: "BIBLE",
      scripture_refs: "Mt 13,1-52",
      topic_code: "CD_KT_02",
      topic_name: "Các Dụ Ngôn Nước Trời",
    },
  ] as const;

  for (const item of samplePairs) {
    let lesson = existingLessons.find(
      (l) =>
        l.class_id === targetClass.id &&
        l.title === item.title &&
        l.subject_id === item.subject_id
    );
    if (!lesson) {
      lesson = await store.insert("Lessons", {
        id: createId("lsn"),
        subject_id: item.subject_id,
        class_id: targetClass.id,
        school_year_id: year.id,
        chapter_name: item.chapter_name,
        lesson_number: String(item.lesson_number),
        title: item.title,
        key_points: `Nội dung trọng tâm của Bài ${item.lesson_number}: ${item.title}.`,
        scripture_refs: item.scripture_refs,
        characters: "",
        events: "",
        objectives: `Giúp học viên nắm vững bài học "${item.title}".`,
        references_json: "[]",
        status: "ACTIVE",
        created_at: ts,
        updated_at: ts,
        created_by: actorId,
        updated_by: actorId,
      });
      console.log(`[LESSON] Đã tạo: Bài ${item.lesson_number} - ${item.title}`);
    } else {
      console.log(`[LESSON] Đã tồn tại: Bài ${item.lesson_number} - ${item.title}`);
    }

    const topicFound = existingTopics.find(
      (t) => (t.code ?? "").toUpperCase() === item.topic_code
    );
    if (!topicFound) {
      await store.insert("Topics", {
        id: createId("top"),
        subject_id: item.subject_id,
        lesson_id: lesson.id,
        code: item.topic_code,
        name: item.topic_name,
        description: `Chủ đề tương ứng với Bài ${item.lesson_number}: ${item.title}.`,
        content_group: item.content_group,
        outline_notes: `Trích dẫn: ${item.scripture_refs}`,
        memorize_points: "",
        status: "ACTIVE",
        created_at: ts,
        updated_at: ts,
        created_by: actorId,
        updated_by: actorId,
      });
      console.log(`[TOPIC] Đã tạo: ${item.topic_name} (${item.topic_code}) -> Bài ${item.lesson_number}`);
    } else {
      console.log(`[TOPIC] Đã tồn tại: ${item.topic_name} (${item.topic_code})`);
    }
  }

  console.log("\n=== HOÀN TẤT TẠO 1 NĂM HỌC, 2 HỌC KỲ, 5 BÀI HỌC & 5 CHỦ ĐỀ ===");
}

main().catch((err) => {
  console.error("Lỗi tạo dữ liệu mẫu:", err);
  process.exit(1);
});

