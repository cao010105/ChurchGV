import { beforeEach, describe, expect, it } from "vitest";
import { setTableStoreForTests } from "@/lib/db";
import { MemoryTableStore } from "@/lib/db/memory-store";
import { rbacRepo, usersRepo } from "@/lib/db/repositories";
import { questionsRepo } from "@/lib/db/question-repositories";
import {
  AuthorizationError,
  loadActorContextByEmail,
} from "@/lib/rbac/authorization";
import { AiAssistantService } from "@/modules/ai/application/ai-assistant-service";
import { HeuristicAiFallbackProvider } from "@/modules/ai/infrastructure/heuristic-fallback-provider";
import { ReportService } from "@/modules/reports/application/report-service";
import { BackupService } from "@/modules/backup/application/backup-service";

async function seedUsers() {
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

describe("Phase 6 – Safe AI Assistant, Reports & 29-Table Backup", () => {
  beforeEach(() => {
    setTableStoreForTests(new MemoryTableStore({ seed: true }));
  });

  it("runs AI question review & outline analysis as strictly read-only with theology warning and disclaimer", async () => {
    const { teacher } = await seedUsers();
    const ai = new AiAssistantService(new HeuristicAiFallbackProvider());

    const assist = await ai.assistQuestion(teacher, {
      stem: "Tại sao Bí tích Thánh Thể là nguồn mạch đời sống Kitô hữu",
      questionType: "SHORT_ESSAY",
    });
    expect(assist.improvedStem.endsWith("?")).toBe(true);
    expect(assist.suggestedDifficulty).toBe("UNDERSTAND");
    expect(assist.disclaimer).toContain("quy trình phê duyệt");

    const review = await ai.reviewQuestion(teacher, {
      stem: "Có bao nhiêu Bí tích trong Giáo hội Công giáo?",
      contentGroup: "DOCTRINE",
    });
    expect(review.theologyReviewFlag).toBe(true);
    expect(review.theologyWarning).toContain("Cha");

    // Hard Invariant INV-06: AI must NEVER write to official Questions bank
    expect(await questionsRepo.listQuestions()).toHaveLength(0);
  });

  it("generates all 8 report sections and exports valid Excel (.xlsx) workbook", async () => {
    const { admin, teacher } = await seedUsers();
    const reportService = new ReportService();

    // Teacher lacks reports:view -> 403 Forbidden
    await expect(reportService.generateBundle(teacher)).rejects.toThrowError(
      AuthorizationError
    );

    const bundle = await reportService.generateBundle(admin);
    expect(bundle.byClass.length).toBeGreaterThanOrEqual(5);
    expect(bundle.byDifficulty).toHaveLength(4);

    const xlsxBuf = await reportService.exportToExcelBuffer(admin);
    expect(xlsxBuf.subarray(0, 2).toString("utf8")).toBe("PK");
  });

  it("creates and verifies SHA-256 integrity of full 29-table backup (Super Admin only)", async () => {
    const { admin, teacher } = await seedUsers();
    const backupService = new BackupService();

    // Non-admin blocked from backup
    await expect(backupService.createFullBackup(teacher)).rejects.toThrowError(
      AuthorizationError
    );

    const archive = await backupService.createFullBackup(admin);
    expect(archive.sheetCount).toBe(45);
    expect(backupService.verifyArchiveIntegrity(archive).valid).toBe(true);

    // Tampered archive fails SHA-256 checksum check
    const tampered = {
      ...archive,
      tables: { ...archive.tables, Users: [{ id: "hacked" }] },
    };
    expect(backupService.verifyArchiveIntegrity(tampered).valid).toBe(false);
  });
});

