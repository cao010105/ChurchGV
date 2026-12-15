"use client";

import React, { useState } from "react";
import type {
  AiDocumentRecord,
  DocumentAccessScope,
  KnowledgeCategory,
} from "@/modules/ai-core/knowledge/knowledge-repositories";
import { KNOWLEDGE_CATEGORY_LABELS } from "@/modules/ai-core/knowledge/knowledge-repositories";
import type { BibleAssistantOutput } from "@/modules/ai-core/agents/bible-knowledge-agent";
import { formatStatusLabel } from "@/lib/ui/labels";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  DEFAULT_PAGE_SIZE,
  Pagination,
  paginateItems,
} from "@/components/ui/pagination";
import {
  BookOpen,
  FileUp,
  Search,
  CheckCircle2,
  XCircle,
  Archive,
  AlertTriangle,
  ShieldAlert,
} from "lucide-react";

interface KnowledgeRagPanelProps {
  initialDocuments: AiDocumentRecord[];
  canCreateKnowledge: boolean;
  canApproveKnowledge: boolean;
  onActivityRecorded?: () => void;
}

const ACCESS_SCOPE_LABELS: Record<DocumentAccessScope, string> = {
  ALL: "Toàn Ban Giáo Lý",
  CLASS: "Theo lớp phân công",
  ADMIN_ONLY: "Nội bộ Quản trị & Cha",
};

export function KnowledgeRagPanel({
  initialDocuments,
  canCreateKnowledge,
  canApproveKnowledge,
  onActivityRecorded,
}: KnowledgeRagPanelProps) {
  const [subTab, setSubTab] = useState<"bible" | "documents">("bible");
  const [documents, setDocuments] = useState(initialDocuments);
  const [docPage, setDocPage] = useState(1);

  // Bible RAG state
  const [query, setQuery] = useState("");
  const [bibleResult, setBibleResult] = useState<BibleAssistantOutput | null>(
    null
  );

  // Upload document state
  const [docTitle, setDocTitle] = useState("");
  const [docCategory, setDocCategory] =
    useState<KnowledgeCategory>("BIBLE_KNOWLEDGE");
  const [docScope, setDocScope] = useState<DocumentAccessScope>("ALL");
  const [docSource, setDocSource] = useState("");
  const [docRawText, setDocRawText] = useState("");
  const [docFile, setDocFile] = useState<File | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const pagedDocs = paginateItems(documents, docPage, DEFAULT_PAGE_SIZE);

  async function refreshDocs() {
    const res = await fetch("/api/ai/documents");
    if (res.ok) {
      const data = await res.json();
      setDocuments(data.documents);
    }
  }

  async function handleAskBible(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const res = await fetch("/api/ai/bible-assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể tra cứu Kho Tri thức.");
      } else {
        setBibleResult(data.result);
        onActivityRecorded?.();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleUploadDoc(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (!docFile && !docRawText.trim()) {
      setError("Vui lòng chọn tệp tài liệu (.docx, .pdf, .txt) hoặc dán nội dung văn bản.");
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.append("title", docTitle || docFile?.name || "Tài liệu Giáo lý");
      form.append("category", docCategory);
      form.append("accessScope", docScope);
      form.append("sourceInfo", docSource);
      if (docRawText.trim()) form.append("rawText", docRawText.trim());
      if (docFile) form.append("file", docFile);

      const res = await fetch("/api/ai/read-document", {
        method: "POST",
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể đọc và nạp tài liệu.");
      } else {
        setDocTitle("");
        setDocSource("");
        setDocRawText("");
        setDocFile(null);
        setSuccess(
          `Đã đọc tài liệu "${data.result.document.title}" (${data.result.chunkCount} đoạn trích) và đưa vào hàng chờ phê duyệt.`
        );
        await refreshDocs();
        onActivityRecorded?.();
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleReviewDoc(
    documentId: string,
    action: "APPROVE" | "REJECT" | "ARCHIVE"
  ) {
    setError(null);
    setSuccess(null);
    setBusy(true);
    try {
      const res = await fetch("/api/ai/documents", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ documentId, action }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Không thể cập nhật trạng thái tài liệu.");
      } else {
        setSuccess(
          action === "APPROVE"
            ? "Đã phê duyệt tài liệu thành nguồn tri thức chính thức cho RAG."
            : action === "REJECT"
              ? "Đã từ chối tài liệu."
              : "Đã lưu trữ tài liệu."
        );
        await refreshDocs();
        onActivityRecorded?.();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          variant={subTab === "bible" ? "default" : "outline"}
          onClick={() => setSubTab("bible")}
        >
          <BookOpen className="h-4 w-4" />
          1. Trợ lý Kinh Thánh &amp; Giáo lý (RAG)
        </Button>
        <Button
          type="button"
          size="sm"
          variant={subTab === "documents" ? "default" : "outline"}
          onClick={() => setSubTab("documents")}
        >
          <FileUp className="h-4 w-4" />
          2. Kho Tri thức &amp; Đọc Tài liệu ({documents.length})
        </Button>
      </div>

      {error && (
        <div className="rounded-[var(--radius-md)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-soft)] p-3 text-sm text-[var(--color-danger)]">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-[var(--radius-md)] border border-[var(--color-success)]/30 bg-[var(--color-success-soft)] p-3 text-sm text-[var(--color-success)]">
          {success}
        </div>
      )}

      {/* SUB-TAB 1: BIBLE & CHURCH KNOWLEDGE ASSISTANT */}
      {subTab === "bible" && (
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Tra cứu Kinh Thánh &amp; Giáo lý có Trích dẫn Nguồn</CardTitle>
              <CardDescription>
                Trợ lý AI chỉ sử dụng tài liệu đã được phê duyệt trong Kho Tri
                thức Hội Thánh thuộc phạm vi quyền của bạn, và sẽ từ chối kết
                luận nếu thiếu căn cứ.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAskBible} className="space-y-3">
                <textarea
                  rows={3}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Nhập câu hỏi Kinh Thánh, trích dẫn cần đối chiếu hoặc thắc mắc giáo lý (VD: Ý nghĩa Bí Tích Thêm Sức theo giáo trình)..."
                  required
                  className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm"
                />
                <Button type="submit" disabled={busy || query.trim().length < 3}>
                  <Search className="h-4 w-4" />
                  {busy ? "Đang tra cứu Kho Tri thức..." : "Tra cứu có trích dẫn"}
                </Button>
              </form>
            </CardContent>
          </Card>

          {bibleResult && (
            <Card>
              <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
                <CardTitle>Kết quả Tra cứu</CardTitle>
                <Badge
                  variant={
                    bibleResult.evidenceLevel === "SUFFICIENT"
                      ? "success"
                      : "warning"
                  }
                >
                  {bibleResult.evidenceLevel === "SUFFICIENT"
                    ? `Đủ căn cứ (${bibleResult.citations.length} nguồn duyệt)`
                    : "Thiếu căn cứ – Từ chối kết luận"}
                </Badge>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div className="whitespace-pre-wrap leading-relaxed text-[var(--color-text-primary)]">
                  {bibleResult.answer}
                </div>

                {bibleResult.warnings.length > 0 && (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    <div className="flex items-center gap-1.5 font-semibold">
                      <ShieldAlert className="h-4 w-4 shrink-0" />
                      Lưu ý thẩm định giáo lý:
                    </div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-5">
                      {bibleResult.warnings.map((w, i) => (
                        <li key={i}>{w}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {bibleResult.citations.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold uppercase text-[var(--color-text-secondary)]">
                      Nguồn tài liệu chính thức đã trích dẫn:
                    </div>
                    <div className="space-y-2">
                      {bibleResult.citations.map((c, idx) => (
                        <div
                          key={`${c.documentId}-${idx}`}
                          className="rounded-md border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center gap-2 font-semibold text-[var(--color-text-primary)]">
                            <span>
                              [Nguồn {idx + 1}] {c.documentTitle}
                            </span>
                            <Badge variant="muted">{c.chapterOrLesson}</Badge>
                            <Badge variant="muted">{c.pageRef}</Badge>
                            {c.scriptureRefs && (
                              <Badge variant="navy">{c.scriptureRefs}</Badge>
                            )}
                          </div>
                          <p className="mt-1.5 text-[var(--color-text-secondary)]">
                            &ldquo;{c.excerpt}&rdquo;
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-1.5 text-xs text-[var(--color-text-secondary)]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{bibleResult.disclaimer}</span>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* SUB-TAB 2: KNOWLEDGE BASE & DOCUMENT READER */}
      {subTab === "documents" && (
        <div className="space-y-5">
          {canCreateKnowledge && (
            <Card>
              <CardHeader>
                <CardTitle>Tải lên &amp; Đọc Tài liệu vào Kho Tri thức Hội Thánh</CardTitle>
                <CardDescription>
                  Hỗ trợ tệp Word (.docx), PDF (.pdf), văn bản (.txt) hoặc dán
                  trực tiếp nội dung. Tài liệu mới luôn ở trạng thái Chờ duyệt
                  trước khi trở thành nguồn chính thức.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleUploadDoc} className="space-y-4">
                  <div className="grid gap-3 md:grid-cols-3">
                    <Input
                      value={docTitle}
                      onChange={(e) => setDocTitle(e.target.value)}
                      placeholder="Tên tài liệu (VD: Giáo trình Thêm Sức 2)"
                      required
                    />
                    <select
                      value={docCategory}
                      onChange={(e) =>
                        setDocCategory(e.target.value as KnowledgeCategory)
                      }
                      className="h-10 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
                    >
                      {(
                        Object.keys(KNOWLEDGE_CATEGORY_LABELS) as KnowledgeCategory[]
                      ).map((k) => (
                        <option key={k} value={k}>
                          {KNOWLEDGE_CATEGORY_LABELS[k]}
                        </option>
                      ))}
                    </select>
                    <select
                      value={docScope}
                      onChange={(e) =>
                        setDocScope(e.target.value as DocumentAccessScope)
                      }
                      className="h-10 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm"
                    >
                      <option value="ALL">Phạm vi: Toàn Ban Giáo Lý</option>
                      <option value="ADMIN_ONLY">
                        Phạm vi: Nội bộ Quản trị &amp; Cha
                      </option>
                    </select>
                  </div>

                  <div className="grid gap-3 md:grid-cols-2">
                    <Input
                      value={docSource}
                      onChange={(e) => setDocSource(e.target.value)}
                      placeholder="Nguồn xuất bản (VD: TGP Sài Gòn – Ban Giáo Lý)"
                    />
                    <input
                      type="file"
                      accept=".txt,.md,.docx,.pdf"
                      onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                      className="h-10 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-xs"
                    />
                  </div>

                  <textarea
                    rows={4}
                    value={docRawText}
                    onChange={(e) => setDocRawText(e.target.value)}
                    placeholder="Hoặc dán trực tiếp nội dung bài học / đoạn Kinh Thánh vào đây..."
                    className="w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm"
                  />

                  <Button type="submit" disabled={busy}>
                    <FileUp className="h-4 w-4" />
                    {busy ? "Đang đọc & tách đoạn..." : "Đọc & Nạp vào Kho Tri thức"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Danh sách Tài liệu Kho Tri thức ({documents.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {documents.length === 0 ? (
                <p className="py-8 text-center text-sm text-[var(--color-text-secondary)]">
                  Chưa có tài liệu nào trong Kho Tri thức Hội Thánh.
                </p>
              ) : (
                <>
                  <div className="divide-y divide-[var(--color-border)]/70">
                    {pagedDocs.items.map((doc) => (
                      <div
                        key={doc.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-[var(--color-text-primary)]">
                              {doc.title}
                            </span>
                            <Badge variant="muted">
                              {KNOWLEDGE_CATEGORY_LABELS[doc.category]}
                            </Badge>
                            <Badge variant="navy">
                              {ACCESS_SCOPE_LABELS[doc.access_scope]}
                            </Badge>
                            <Badge
                              variant={
                                doc.approval_status === "APPROVED"
                                  ? "success"
                                  : doc.approval_status === "PENDING"
                                    ? "warning"
                                    : doc.approval_status === "REJECTED"
                                      ? "danger"
                                      : "muted"
                              }
                            >
                              {formatStatusLabel(doc.approval_status)}
                            </Badge>
                          </div>
                          {doc.source_info && (
                            <p className="text-xs text-[var(--color-text-secondary)]">
                              Nguồn: {doc.source_info}
                            </p>
                          )}
                        </div>

                        {canApproveKnowledge && (
                          <div className="flex flex-wrap gap-1.5">
                            {doc.approval_status !== "APPROVED" && (
                              <Button
                                type="button"
                                size="sm"
                                disabled={busy}
                                onClick={() => handleReviewDoc(doc.id, "APPROVE")}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Phê duyệt
                              </Button>
                            )}
                            {doc.approval_status === "PENDING" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => handleReviewDoc(doc.id, "REJECT")}
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Từ chối
                              </Button>
                            )}
                            {doc.approval_status !== "ARCHIVED" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => handleReviewDoc(doc.id, "ARCHIVE")}
                              >
                                <Archive className="h-3.5 w-3.5" />
                                Lưu trữ
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  <Pagination
                    page={pagedDocs.page}
                    pageSize={DEFAULT_PAGE_SIZE}
                    total={pagedDocs.total}
                    onPageChange={setDocPage}
                  />
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

