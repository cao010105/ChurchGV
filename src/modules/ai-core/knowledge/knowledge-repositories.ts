import { getTableStore } from "@/lib/db";
import type { RowObject } from "@/lib/db/store";
import { createId, nowIso, toNumber } from "@/lib/utils";

export type KnowledgeCategory =
  | "BIBLE_KNOWLEDGE"
  | "CHURCH_CURRICULUM"
  | "OFFICIAL_LESSONS"
  | "THEOLOGY_DOCUMENTS"
  | "TEACHING_MATERIALS"
  | "TRAINING_MATERIALS"
  | "APPROVED_QUESTIONS"
  | "OTHER_APPROVED";

export type DocumentApprovalStatus =
  | "DRAFT"
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "ARCHIVED";

export type DocumentAccessScope = "ALL" | "CLASS" | "ADMIN_ONLY";

export const KNOWLEDGE_CATEGORY_LABELS: Record<KnowledgeCategory, string> = {
  BIBLE_KNOWLEDGE: "Kinh Thánh",
  CHURCH_CURRICULUM: "Chương trình Giáo lý",
  OFFICIAL_LESSONS: "Bài học chính thức",
  THEOLOGY_DOCUMENTS: "Tài liệu Thần học",
  TEACHING_MATERIALS: "Tài liệu Giảng dạy",
  TRAINING_MATERIALS: "Tài liệu Huấn luyện",
  APPROVED_QUESTIONS: "Ngân hàng Câu hỏi đã duyệt",
  OTHER_APPROVED: "Tài liệu khác được duyệt",
};

export interface AiDocumentRecord {
  id: string;
  title: string;
  doc_type: string;
  category: KnowledgeCategory;
  current_version_id: string;
  approval_status: DocumentApprovalStatus;
  access_scope: DocumentAccessScope;
  department_id: string;
  class_id: string;
  subject_id: string;
  source_info: string;
  uploaded_by: string;
  approved_by: string;
  approved_at: string;
  created_at: string;
  updated_at: string;
}

export interface AiDocumentVersionRecord {
  id: string;
  document_id: string;
  version_number: number;
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  storage_ref: string;
  summary: string;
  chunk_count: number;
  status: string;
  created_by: string;
  created_at: string;
}

export interface AiDocumentChunkRecord {
  id: string;
  document_id: string;
  version_id: string;
  chunk_index: number;
  chapter_or_lesson: string;
  page_ref: string;
  scripture_refs: string;
  content_text: string;
  keywords: string;
  created_at: string;
}

function parseDoc(r: RowObject): AiDocumentRecord {
  return {
    id: r.id,
    title: r.title || "",
    doc_type: r.doc_type || "TXT",
    category: (r.category || "CHURCH_CURRICULUM") as KnowledgeCategory,
    current_version_id: r.current_version_id || "",
    approval_status: (r.approval_status || "PENDING") as DocumentApprovalStatus,
    access_scope: (r.access_scope || "ALL") as DocumentAccessScope,
    department_id: r.department_id || "",
    class_id: r.class_id || "",
    subject_id: r.subject_id || "",
    source_info: r.source_info || "",
    uploaded_by: r.uploaded_by || "",
    approved_by: r.approved_by || "",
    approved_at: r.approved_at || "",
    created_at: r.created_at || "",
    updated_at: r.updated_at || "",
  };
}

function parseVersion(r: RowObject): AiDocumentVersionRecord {
  return {
    id: r.id,
    document_id: r.document_id || "",
    version_number: toNumber(r.version_number, 1),
    file_name: r.file_name || "",
    mime_type: r.mime_type || "",
    file_size_bytes: toNumber(r.file_size_bytes, 0),
    storage_ref: r.storage_ref || "",
    summary: r.summary || "",
    chunk_count: toNumber(r.chunk_count, 0),
    status: r.status || "ACTIVE",
    created_by: r.created_by || "",
    created_at: r.created_at || "",
  };
}

function parseChunk(r: RowObject): AiDocumentChunkRecord {
  return {
    id: r.id,
    document_id: r.document_id || "",
    version_id: r.version_id || "",
    chunk_index: toNumber(r.chunk_index, 0),
    chapter_or_lesson: r.chapter_or_lesson || "",
    page_ref: r.page_ref || "",
    scripture_refs: r.scripture_refs || "",
    content_text: r.content_text || "",
    keywords: r.keywords || "",
    created_at: r.created_at || "",
  };
}

export const knowledgeRepo = {
  async listDocuments(): Promise<AiDocumentRecord[]> {
    const rows = await getTableStore().getAll("AI_Documents");
    return rows
      .map(parseDoc)
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  },

  async findDocumentById(id: string): Promise<AiDocumentRecord | null> {
    const row = await getTableStore().findById("AI_Documents", id);
    return row ? parseDoc(row) : null;
  },

  async createDocument(input: {
    title: string;
    doc_type: string;
    category: KnowledgeCategory;
    access_scope: DocumentAccessScope;
    department_id?: string;
    class_id?: string;
    subject_id?: string;
    source_info?: string;
    uploaded_by: string;
  }): Promise<AiDocumentRecord> {
    const ts = nowIso();
    const saved = await getTableStore().insert("AI_Documents", {
      id: createId("doc"),
      title: input.title.trim(),
      doc_type: input.doc_type.toUpperCase(),
      category: input.category,
      current_version_id: "",
      // Hard governance rule: newly uploaded documents NEVER enter as APPROVED
      approval_status: "PENDING",
      access_scope: input.access_scope,
      department_id: input.department_id ?? "",
      class_id: input.class_id ?? "",
      subject_id: input.subject_id ?? "",
      source_info: input.source_info?.trim() ?? "",
      uploaded_by: input.uploaded_by,
      approved_by: "",
      approved_at: "",
      created_at: ts,
      updated_at: ts,
    });
    return parseDoc(saved);
  },

  async updateDocument(
    id: string,
    patch: Partial<{
      current_version_id: string;
      approval_status: DocumentApprovalStatus;
      approved_by: string;
      approved_at: string;
      access_scope: DocumentAccessScope;
      source_info: string;
    }>
  ): Promise<AiDocumentRecord | null> {
    const updated = await getTableStore().updateById("AI_Documents", id, {
      ...patch,
      updated_at: nowIso(),
    });
    return updated ? parseDoc(updated) : null;
  },

  async createVersion(input: {
    document_id: string;
    version_number: number;
    file_name: string;
    mime_type: string;
    file_size_bytes: number;
    storage_ref?: string;
    summary: string;
    chunk_count: number;
    created_by: string;
  }): Promise<AiDocumentVersionRecord> {
    const saved = await getTableStore().insert("AI_Document_Versions", {
      id: createId("dvr"),
      document_id: input.document_id,
      version_number: String(input.version_number),
      file_name: input.file_name,
      mime_type: input.mime_type,
      file_size_bytes: String(input.file_size_bytes),
      storage_ref: input.storage_ref ?? "",
      summary: input.summary.slice(0, 1000),
      chunk_count: String(input.chunk_count),
      status: "ACTIVE",
      created_by: input.created_by,
      created_at: nowIso(),
    });
    return parseVersion(saved);
  },

  async listVersionsByDocument(
    documentId: string
  ): Promise<AiDocumentVersionRecord[]> {
    const rows = await getTableStore().getAll("AI_Document_Versions");
    return rows
      .map(parseVersion)
      .filter((v) => v.document_id === documentId)
      .sort((a, b) => b.version_number - a.version_number);
  },

  async insertChunks(
    chunks: Array<{
      document_id: string;
      version_id: string;
      chunk_index: number;
      chapter_or_lesson: string;
      page_ref: string;
      scripture_refs: string;
      content_text: string;
      keywords: string;
    }>
  ): Promise<AiDocumentChunkRecord[]> {
    if (chunks.length === 0) return [];
    const ts = nowIso();
    const rows: RowObject[] = chunks.map((c) => ({
      id: createId("dch"),
      document_id: c.document_id,
      version_id: c.version_id,
      chunk_index: String(c.chunk_index),
      chapter_or_lesson: c.chapter_or_lesson.slice(0, 120),
      page_ref: c.page_ref.slice(0, 40),
      scripture_refs: c.scripture_refs.slice(0, 200),
      content_text: c.content_text.slice(0, 4000),
      keywords: c.keywords.slice(0, 500),
      created_at: ts,
    }));
    const saved = await getTableStore().insertMany("AI_Document_Chunks", rows);
    return saved.map(parseChunk);
  },

  async loadKnowledgeSnapshot() {
    const data = await getTableStore().getMany([
      "AI_Documents",
      "AI_Document_Versions",
      "AI_Document_Chunks",
    ]);
    return {
      documents: data.AI_Documents.map(parseDoc),
      versions: data.AI_Document_Versions.map(parseVersion),
      chunks: data.AI_Document_Chunks.map(parseChunk),
    };
  },
};

