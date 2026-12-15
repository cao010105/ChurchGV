import zlib from "zlib";
import { beforeEach, describe, expect, it } from "vitest";
import { setTableStoreForTests } from "@/lib/db";
import { MemoryTableStore } from "@/lib/db/memory-store";
import { rbacRepo, usersRepo } from "@/lib/db/repositories";
import { loadActorContextByEmail } from "@/lib/rbac/authorization";
import { AiDocumentReaderAgent } from "@/modules/ai-core/agents/document-reader-agent";
import { AiBibleKnowledgeAgent } from "@/modules/ai-core/agents/bible-knowledge-agent";

function buildMinimalDocxBuffer(paragraphText: string): Buffer {
  const xml = `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${paragraphText}</w:t></w:r></w:p></w:body></w:document>`;
  const fileNameBuf = Buffer.from("word/document.xml", "utf8");
  const compressed = zlib.deflateRawSync(Buffer.from(xml, "utf8"));
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0); // PK\x03\x04
  header.writeUInt16LE(20, 4);
  header.writeUInt16LE(0, 6);
  header.writeUInt16LE(8, 8); // Deflate
  header.writeUInt32LE(compressed.length, 18);
  header.writeUInt32LE(Buffer.byteLength(xml, "utf8"), 22);
  header.writeUInt16LE(fileNameBuf.length, 26);
  header.writeUInt16LE(0, 28);
  return Buffer.concat([header, fileNameBuf, compressed]);
}

function buildMinimalPdfBuffer(text: string): Buffer {
  const safeText = text.replace(/[()\\]/g, "");
  const pdf = `%PDF-1.4\n1 0 obj\n<< /Length 44 >>\nstream\nBT\n/F1 12 Tf\n72 720 Td\n(${safeText}) Tj\nET\nendstream\nendobj\n%%EOF`;
  return Buffer.from(pdf, "latin1");
}

async function seedActors() {
  const adminU = await usersRepo.create({
    email: "admin@church.org",
    full_name: "Quản trị tối cao",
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
    [{ scope_type: "CLASS", scope_id: "cls_sector_chien", can_approve: false }],
    "system"
  );

  return {
    admin: (await loadActorContextByEmail("admin@church.org"))!,
    teacher: (await loadActorContextByEmail("gv@church.org"))!,
  };
}

describe("Phase 3 – Church Knowledge Base, Document Reader & Bible RAG", () => {
  beforeEach(() => {
    setTableStoreForTests(new MemoryTableStore({ seed: true }));
  });

  it("AI-AT-007 & AI-AT-008: refuses when no APPROVED source exists, and returns citations after approval", async () => {
    const { admin, teacher } = await seedActors();

    // 1. Ingest a Bible document -> starts as PENDING (NOT official yet)
    const ingested = await AiDocumentReaderAgent.ingestDocument(admin, {
      title: "Giáo trình Tin Mừng Mát-thêu",
      fileName: "tin-mung-mt.txt",
      mimeType: "text/plain",
      category: "BIBLE_KNOWLEDGE",
      accessScope: "ALL",
      sourceInfo: "Ban Giáo Lý Giáo Xứ Gò Vấp",
      rawText:
        "Bài 1: Muối cho đời và ánh sáng cho trần gian.\nChúa Giêsu dạy trong Mt 5,13-14 rằng chính anh em là muối cho đời và ánh sáng cho trần gian.",
    });
    expect(ingested.document.approval_status).toBe("PENDING");
    expect(ingested.detectedScriptureRefs).toContain("Mt 5,13-14");

    // AI-AT-008: Before approval, AI MUST refuse to conclude (anti-hallucination)
    const beforeApproval = await AiBibleKnowledgeAgent.ask(teacher, {
      query: "Chúa Giêsu dạy gì trong Mt 5,13-14 về muối cho đời?",
    });
    expect(beforeApproval.insufficientEvidence).toBe(true);
    expect(beforeApproval.citations).toHaveLength(0);

    // 2. Human admin approves the document
    await AiDocumentReaderAgent.reviewDocument(
      admin,
      ingested.document.id,
      "APPROVE"
    );

    // AI-AT-007: After approval, RAG returns grounded answer with citations
    const afterApproval = await AiBibleKnowledgeAgent.ask(teacher, {
      query: "Chúa Giêsu dạy gì trong Mt 5,13-14 về muối cho đời?",
    });
    expect(afterApproval.insufficientEvidence).toBe(false);
    expect(afterApproval.citations.length).toBeGreaterThanOrEqual(1);
    expect(afterApproval.citations[0].documentTitle).toBe(
      "Giáo trình Tin Mừng Mát-thêu"
    );
    expect(afterApproval.citations[0].scriptureRefs).toContain("Mt 5,13-14");
  });

  it("AI-AT-009 & AI-AT-010: reads and extracts text from real PDF and DOCX buffers", async () => {
    const { admin } = await seedActors();

    // AI-AT-009: PDF parsing
    const pdfBuf = buildMinimalPdfBuffer(
      "Bai 2: Bi Tich Thanh The la nguon mach doi song Kito huu theo Lc 22,19."
    );
    const pdfRes = await AiDocumentReaderAgent.ingestDocument(admin, {
      title: "Tài liệu PDF Bí Tích Thánh Thể",
      fileName: "thanh-the.pdf",
      mimeType: "application/pdf",
      category: "OFFICIAL_LESSONS",
      accessScope: "ALL",
      buffer: pdfBuf,
    });
    expect(pdfRes.document.doc_type).toBe("PDF");
    expect(pdfRes.chunkCount).toBeGreaterThanOrEqual(1);
    expect(pdfRes.detectedScriptureRefs).toContain("Lc 22,19");

    // AI-AT-010: DOCX parsing
    const docxBuf = buildMinimalDocxBuffer(
      "Bài 3: Bí Tích Thêm Sức ban tràn đầy Chúa Thánh Thần theo Cv 2,1-4."
    );
    const docxRes = await AiDocumentReaderAgent.ingestDocument(admin, {
      title: "Tài liệu Word Bí Tích Thêm Sức",
      fileName: "them-suc.docx",
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      category: "OFFICIAL_LESSONS",
      accessScope: "ALL",
      buffer: docxBuf,
    });
    expect(docxRes.document.doc_type).toBe("DOCX");
    expect(docxRes.chunkCount).toBeGreaterThanOrEqual(1);
    expect(docxRes.detectedScriptureRefs).toContain("Cv 2,1-4");
  });

  it("AI-AT-019: prevents teacher from accessing ADMIN_ONLY documents via RAG or document list", async () => {
    const { admin, teacher } = await seedActors();

    const secretDoc = await AiDocumentReaderAgent.ingestDocument(admin, {
      title: "Tài liệu nội bộ Ban Quản trị về đề thi cuối năm",
      fileName: "noi-bo.txt",
      mimeType: "text/plain",
      category: "THEOLOGY_DOCUMENTS",
      accessScope: "ADMIN_ONLY",
      rawText:
        "Đây là nội dung mật chỉ dành cho Ban Quản trị và Cha về kế hoạch kiểm tra đặc biệt.",
    });
    await AiDocumentReaderAgent.reviewDocument(admin, secretDoc.document.id, "APPROVE");

    // Teacher cannot see ADMIN_ONLY doc in list
    const teacherDocs = await AiDocumentReaderAgent.listDocuments(teacher);
    expect(teacherDocs.some((d) => d.id === secretDoc.document.id)).toBe(false);

    // Teacher RAG query cannot retrieve ADMIN_ONLY doc
    const teacherRag = await AiBibleKnowledgeAgent.ask(teacher, {
      query: "kế hoạch kiểm tra đặc biệt nội dung mật",
    });
    expect(teacherRag.insufficientEvidence).toBe(true);
    expect(teacherRag.citations).toHaveLength(0);

    // Admin CAN retrieve ADMIN_ONLY doc
    const adminRag = await AiBibleKnowledgeAgent.ask(admin, {
      query: "kế hoạch kiểm tra đặc biệt nội dung mật",
    });
    expect(adminRag.insufficientEvidence).toBe(false);
    expect(adminRag.citations[0].documentId).toBe(secretDoc.document.id);
  });
});

