import { assertPermission } from "@/lib/rbac/authorization";
import { BusinessRuleError, NotFoundError } from "@/shared/domain/errors";
import { nowIso } from "@/lib/utils";
import type { ActorContext } from "@/types/domain";
import { AiPermissionGuard, PromptInjectionGuard } from "../domain/guards";
import { aiAuditRepo } from "../infrastructure/ai-repositories";
import {
  knowledgeRepo,
  type AiDocumentRecord,
  type DocumentAccessScope,
  type KnowledgeCategory,
} from "../knowledge/knowledge-repositories";
import { parseAndChunkDocument } from "../knowledge/document-parser";
import { canActorAccessDocument } from "../knowledge/rag-engine";

const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB

export interface IngestDocumentInput {
  title: string;
  fileName: string;
  mimeType: string;
  category: KnowledgeCategory;
  accessScope: DocumentAccessScope;
  departmentId?: string;
  classId?: string;
  subjectId?: string;
  sourceInfo?: string;
  buffer?: Buffer;
  rawText?: string;
}

export class AiDocumentReaderAgent {
  /**
   * Lists knowledge documents visible to the actor.
   */
  static async listDocuments(actor: ActorContext | null) {
    AiPermissionGuard.assertAiCenterEnabled();
    const active = assertPermission(actor, "knowledge", "VIEW");
    const all = await knowledgeRepo.listDocuments();
    return all.filter((d) => canActorAccessDocument(active, d));
  }

  /**
   * Reads, parses, chunks, and registers a document into Church Knowledge Base.
   * Hard Governance Rule: Uploaded documents ALWAYS start as PENDING and NEVER auto-approve.
   */
  static async ingestDocument(
    actor: ActorContext | null,
    input: IngestDocumentInput
  ) {
    AiPermissionGuard.assertAiCenterEnabled();
    const active = assertPermission(actor, "knowledge", "CREATE");

    if (input.buffer && input.buffer.length > MAX_FILE_BYTES) {
      throw new BusinessRuleError(
        "Kích thước tệp vượt quá giới hạn tối đa 10MB.",
        "FILE_TOO_LARGE"
      );
    }

    const parsed = parseAndChunkDocument({
      fileName: input.fileName,
      mimeType: input.mimeType,
      buffer: input.buffer,
      rawText: input.rawText,
    });

    if (!parsed.extractedText.trim()) {
      throw new BusinessRuleError(
        "Không thể trích xuất văn bản từ tệp này (tệp ảnh/scan cần bổ sung nội dung văn bản hoặc bật OCR Gemini).",
        "EMPTY_DOCUMENT_TEXT"
      );
    }

    // Check if document contains obvious prompt injection payloads and log warning (still wrapped safely in RAG)
    const injectionCheck = PromptInjectionGuard.detectInjection(parsed.extractedText);

    const existingDocs = await knowledgeRepo.listDocuments();
    const duplicateTitle = existingDocs.find(
      (d) =>
        d.title.toLowerCase() === input.title.trim().toLowerCase() &&
        d.approval_status !== "ARCHIVED"
    );

    const doc = await knowledgeRepo.createDocument({
      title: input.title,
      doc_type: parsed.docType,
      category: input.category,
      access_scope: input.accessScope,
      department_id: input.departmentId,
      class_id: input.classId,
      subject_id: input.subjectId,
      source_info: input.sourceInfo,
      uploaded_by: active.user.id,
    });

    const version = await knowledgeRepo.createVersion({
      document_id: doc.id,
      version_number: 1,
      file_name: input.fileName,
      mime_type: input.mimeType,
      file_size_bytes: input.buffer?.length ?? Buffer.byteLength(parsed.extractedText, "utf8"),
      summary: parsed.summary,
      chunk_count: parsed.chunks.length,
      created_by: active.user.id,
    });

    await knowledgeRepo.insertChunks(
      parsed.chunks.map((c) => ({
        document_id: doc.id,
        version_id: version.id,
        chunk_index: c.chunkIndex,
        chapter_or_lesson: c.chapterOrLesson,
        page_ref: c.pageRef,
        scripture_refs: c.scriptureRefs.join(", "),
        content_text: c.contentText,
        keywords: c.keywords.join(", "),
      }))
    );

    const updatedDoc =
      (await knowledgeRepo.updateDocument(doc.id, {
        current_version_id: version.id,
      })) ?? doc;

    await aiAuditRepo.record({
      user_id: active.user.id,
      user_email: active.user.email,
      agent_code: "DOCUMENT_READER",
      action: "DOCUMENT_INGEST",
      status: "SUCCESS",
      sources: [input.fileName],
      write_action: `Tải lên tài liệu "${updatedDoc.title}" (${parsed.chunks.length} đoạn, trạng thái Chờ duyệt)`,
      error_message: injectionCheck.detected
        ? "Cảnh báo: phát hiện chuỗi giống chỉ thị hệ thống trong tài liệu (đã cô lập an toàn)."
        : "",
    });

    return {
      document: updatedDoc,
      version,
      parsedSummary: parsed.summary,
      chunkCount: parsed.chunks.length,
      detectedHeadings: parsed.detectedHeadings,
      detectedScriptureRefs: parsed.detectedScriptureRefs,
      duplicateWarning: duplicateTitle
        ? `Cảnh báo: Đã có tài liệu trùng tên "${duplicateTitle.title}" trong kho tri thức.`
        : null,
    };
  }

  /**
   * Human approval workflow for Church Knowledge Base documents.
   */
  static async reviewDocument(
    actor: ActorContext | null,
    documentId: string,
    action: "APPROVE" | "REJECT" | "ARCHIVE"
  ): Promise<AiDocumentRecord> {
    AiPermissionGuard.assertAiCenterEnabled();
    const perm =
      action === "APPROVE"
        ? "APPROVE"
        : action === "REJECT"
          ? "REJECT"
          : "MANAGE";
    const active = assertPermission(actor, "knowledge", perm);

    const doc = await knowledgeRepo.findDocumentById(documentId);
    if (!doc) {
      throw new NotFoundError("Không tìm thấy tài liệu trong Kho Tri thức.");
    }

    const nextStatus =
      action === "APPROVE"
        ? "APPROVED"
        : action === "REJECT"
          ? "REJECTED"
          : "ARCHIVED";

    const updated = await knowledgeRepo.updateDocument(documentId, {
      approval_status: nextStatus,
      ...(action === "APPROVE"
        ? { approved_by: active.user.id, approved_at: nowIso() }
        : {}),
    });

    await aiAuditRepo.record({
      user_id: active.user.id,
      user_email: active.user.email,
      agent_code: "DOCUMENT_READER",
      action: `DOCUMENT_${action}`,
      status: "SUCCESS",
      write_action: `${action === "APPROVE" ? "Phê duyệt" : action === "REJECT" ? "Từ chối" : "Lưu trữ"} tài liệu "${doc.title}"`,
    });

    return updated!;
  }
}

