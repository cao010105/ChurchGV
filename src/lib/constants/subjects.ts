import type { SubjectRecord } from "@/types/domain";

export const FIXED_SUBJECT_CODES = ["GIAO_LY", "KINH_THANH"] as const;
export type FixedSubjectCode = (typeof FIXED_SUBJECT_CODES)[number];

const SYSTEM_TIMESTAMP = "2026-01-01T00:00:00.000Z";

/**
 * Single Source of Truth for the 2 fixed system subjects across CHURCH GV.
 * Applies globally to ALL Departments (Ngành) and ALL Classes (Lớp).
 */
export const FIXED_SYSTEM_SUBJECTS: readonly SubjectRecord[] = [
  {
    id: "sub_giao_ly",
    code: "GIAO_LY",
    name: "Giáo lý",
    description:
      "Môn Giáo lý mặc định của hệ thống, áp dụng chung cho tất cả các Ngành và Lớp.",
    class_ids_json: "[]",
    content_group: "DOCTRINE",
    manager_user_id: "",
    status: "ACTIVE",
    created_at: SYSTEM_TIMESTAMP,
    updated_at: SYSTEM_TIMESTAMP,
    created_by: "system",
    updated_by: "system",
  },
  {
    id: "sub_kinh_thanh",
    code: "KINH_THANH",
    name: "Kinh Thánh",
    description:
      "Môn Kinh Thánh mặc định của hệ thống, áp dụng chung cho tất cả các Ngành và Lớp.",
    class_ids_json: "[]",
    content_group: "BIBLE",
    manager_user_id: "",
    status: "ACTIVE",
    created_at: SYSTEM_TIMESTAMP,
    updated_at: SYSTEM_TIMESTAMP,
    created_by: "system",
    updated_by: "system",
  },
] as const;

export const FIXED_SUBJECT_BY_CODE: Record<FixedSubjectCode, SubjectRecord> = {
  GIAO_LY: FIXED_SYSTEM_SUBJECTS[0],
  KINH_THANH: FIXED_SYSTEM_SUBJECTS[1],
};

export const FIXED_SUBJECT_BY_ID: Record<string, SubjectRecord> = {
  sub_giao_ly: FIXED_SYSTEM_SUBJECTS[0],
  sub_kinh_thanh: FIXED_SYSTEM_SUBJECTS[1],
};

export function getFixedSystemSubjects(): SubjectRecord[] {
  return FIXED_SYSTEM_SUBJECTS.map((s) => ({ ...s }));
}

/**
 * Resolves a fixed system subject from its ID, code (GIAO_LY / KINH_THANH),
 * or Vietnamese name ("Giáo lý" / "Kinh Thánh").
 */
export function resolveFixedSubject(input: string): SubjectRecord | null {
  const raw = String(input ?? "").trim();
  if (!raw) return null;

  if (FIXED_SUBJECT_BY_ID[raw]) {
    return { ...FIXED_SUBJECT_BY_ID[raw] };
  }

  const upper = raw.toUpperCase().replace(/\s+/g, "_");
  if (upper === "GIAO_LY") return { ...FIXED_SUBJECT_BY_CODE.GIAO_LY };
  if (upper === "KINH_THANH") return { ...FIXED_SUBJECT_BY_CODE.KINH_THANH };

  const lower = raw.toLowerCase();
  if (lower === "giáo lý" || lower === "giao ly") {
    return { ...FIXED_SUBJECT_BY_CODE.GIAO_LY };
  }
  if (lower === "kinh thánh" || lower === "kinh thanh") {
    return { ...FIXED_SUBJECT_BY_CODE.KINH_THANH };
  }

  return null;
}

export function isFixedSubjectId(subjectId: string): boolean {
  return Boolean(FIXED_SUBJECT_BY_ID[subjectId]);
}

export function isFixedSubjectCode(code: string): code is FixedSubjectCode {
  const upper = String(code ?? "").trim().toUpperCase();
  return upper === "GIAO_LY" || upper === "KINH_THANH";
}

