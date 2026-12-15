import { describe, expect, it } from "vitest";
import type { ActivityLogRecord } from "@/types/domain";
import {
  formatAuditAction,
  formatAuditDetails,
  formatAuditEntity,
} from "@/lib/audit/format-audit";

function makeLog(overrides: Partial<ActivityLogRecord>): ActivityLogRecord {
  return {
    id: "log_test_01",
    user_id: "usr_test_01",
    user_email: "admin@church.local",
    action: "LOGIN_SUCCESS",
    entity_type: "User",
    entity_id: "usr_test_01",
    changes_json: "{}",
    metadata_json: "{}",
    created_at: "2026-04-19T10:00:00.000Z",
    ...overrides,
  };
}

describe("format-audit human-readable text", () => {
  it("formats common audit actions into plain Vietnamese without raw JSON or braces", () => {
    const samples: ActivityLogRecord[] = [
      makeLog({ action: "LOGIN_SUCCESS", changes_json: "{}" }),
      makeLog({
        action: "CLASS_CREATE",
        entity_type: "Class",
        changes_json: JSON.stringify({
          code: "CHIEN_CON_1",
          name: "Chiên Con 1",
          node_type: "CLASS",
          parent_id: "cls_sector_chien",
        }),
      }),
      makeLog({
        action: "QUESTION_CREATE",
        entity_type: "Question",
        changes_json: JSON.stringify({
          code: "NHCH-CHIEN_CON_1-0001",
          question_type: "MULTIPLE_CHOICE",
          content_group: "DOCTRINE",
          batchImportId: "",
        }),
      }),
      makeLog({
        action: "QUESTION_SUBMIT",
        entity_type: "Question",
        changes_json: JSON.stringify({
          submissionId: "subm_01",
          versionId: "qvr_01",
          requiredSteps: 2,
          policyName: "Quy trình duyệt 2 cấp – Giáo lý",
        }),
      }),
      makeLog({
        action: "EXAM_GENERATE",
        entity_type: "Exam",
        changes_json: JSON.stringify({
          code: "DE-HK1-01",
          mode: "AUTO",
          variantCount: 2,
          questionCount: 10,
        }),
      }),
      makeLog({
        action: "CLASS_UPDATE",
        entity_type: "Class",
        changes_json: JSON.stringify({ status: "ARCHIVED" }),
      }),
      makeLog({
        action: "UNKNOWN_CUSTOM_EVENT",
        entity_type: "Custom",
        changes_json: JSON.stringify({
          id: "raw_123",
          parent_id: "raw_parent",
          name: "Dữ liệu thử nghiệm",
          status: "ACTIVE",
        }),
      }),
    ];

    for (const sample of samples) {
      const text = formatAuditDetails(sample);
      expect(text.length).toBeGreaterThan(0);
      expect(text).not.toContain("{");
      expect(text).not.toContain("}");
      expect(text).not.toContain("parent_id");
      expect(text).not.toContain("submissionId");
      expect(text).not.toContain("versionId");
    }

    expect(formatAuditDetails(samples[1])).toBe('Tạo lớp "Chiên Con 1" (Mã: CHIEN_CON_1)');
    expect(formatAuditDetails(samples[2])).toContain("Trắc nghiệm nhiều đáp án");
    expect(formatAuditDetails(samples[2])).toContain("Giáo lý");
    expect(formatAuditDetails(samples[5])).toBe("Cập nhật lớp (Trạng thái: Đã lưu trữ)");
    expect(formatAuditDetails(samples[6])).toBe(
      "Tên: Dữ liệu thử nghiệm • Trạng thái: Đang hoạt động"
    );
  });

  it("maps action and entity labels cleanly to Vietnamese", () => {
    expect(formatAuditAction("QUESTION_APPROVE_FINAL")).toBe("Phê duyệt chính thức");
    expect(formatAuditEntity("ExamBlueprint")).toBe("Ma trận đề thi");
    expect(formatAuditEntity("Class")).toBe("Ngành / Lớp");
  });
});

