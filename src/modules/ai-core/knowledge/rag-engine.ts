import { canAccessScope } from "@/lib/rbac/authorization";
import type { ActorContext } from "@/types/domain";
import { normalizeVietnameseText } from "../agents/duplicate-classifier-agent";
import {
  knowledgeRepo,
  type AiDocumentChunkRecord,
  type AiDocumentRecord,
} from "./knowledge-repositories";

export interface RetrievedCitation {
  documentId: string;
  documentTitle: string;
  category: string;
  sourceInfo: string;
  chapterOrLesson: string;
  pageRef: string;
  scriptureRefs: string;
  excerpt: string;
  score: number;
}

export interface RagRetrievalResult {
  citations: RetrievedCitation[];
  contextText: string;
  hasSufficientEvidence: boolean;
  scannedApprovedDocs: number;
}

export function canActorAccessDocument(
  actor: ActorContext,
  doc: AiDocumentRecord
): boolean {
  if (actor.roles.includes("SUPER_ADMIN")) return true;

  if (doc.access_scope === "ADMIN_ONLY") {
    return (
      actor.roles.includes("EDUCATION_ADMIN") ||
      actor.roles.includes("PRIEST_APPROVER")
    );
  }

  if (doc.access_scope === "CLASS" && doc.class_id) {
    return canAccessScope(actor, {
      classId: doc.class_id,
      subjectId: doc.subject_id || undefined,
    });
  }

  return true;
}

function scoreChunk(queryNorm: string, queryTokens: string[], chunk: AiDocumentChunkRecord): number {
  const textNorm = normalizeVietnameseText(
    `${chunk.chapter_or_lesson} ${chunk.scripture_refs} ${chunk.content_text} ${chunk.keywords}`
  );
  if (!textNorm) return 0;

  let score = 0;

  // Direct scripture reference match gets high weight
  const refMatches = queryNorm.match(/\b(mt|mc|lc|ga|cv|rm|gl|ep|pl|cl|tv|st|xh)\s*\d+\s*\d+/g) ?? [];
  for (const r of refMatches) {
    if (textNorm.includes(r)) {
      score += 4;
    }
  }

  // Exact phrase bonus
  if (queryNorm.length >= 6 && textNorm.includes(queryNorm)) {
    score += 3;
  }

  // Token overlap ratio
  let matched = 0;
  for (const token of queryTokens) {
    if (textNorm.includes(token)) {
      matched += 1;
    }
  }
  if (queryTokens.length > 0) {
    score += (matched / queryTokens.length) * 3;
  }

  return Number(score.toFixed(3));
}

export class HybridRagEngine {
  /**
   * Executes Permission-aware, Approval-enforced RAG retrieval.
   * ONLY APPROVED documents within the actor's access scope are eligible.
   */
  static async retrieve(
    actor: ActorContext,
    query: string,
    options?: { topK?: number; minScore?: number }
  ): Promise<RagRetrievalResult> {
    const topK = options?.topK ?? 4;
    const minScore = options?.minScore ?? 0.6;

    const snapshot = await knowledgeRepo.loadKnowledgeSnapshot();
    const eligibleDocs = snapshot.documents.filter(
      (d) => d.approval_status === "APPROVED" && canActorAccessDocument(actor, d)
    );
    const eligibleDocMap = new Map(eligibleDocs.map((d) => [d.id, d]));

    const queryNorm = normalizeVietnameseText(query);
    const queryTokens = Array.from(
      new Set(queryNorm.split(" ").filter((t) => t.length >= 2))
    );

    const scored: RetrievedCitation[] = [];

    for (const chunk of snapshot.chunks) {
      const doc = eligibleDocMap.get(chunk.document_id);
      if (!doc) continue;
      if (doc.current_version_id && chunk.version_id !== doc.current_version_id) {
        continue;
      }

      const score = scoreChunk(queryNorm, queryTokens, chunk);
      if (score >= minScore) {
        scored.push({
          documentId: doc.id,
          documentTitle: doc.title,
          category: doc.category,
          sourceInfo: doc.source_info || doc.title,
          chapterOrLesson: chunk.chapter_or_lesson,
          pageRef: chunk.page_ref,
          scriptureRefs: chunk.scripture_refs,
          excerpt: chunk.content_text.slice(0, 600),
          score,
        });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    const topCitations = scored.slice(0, topK);

    const contextText = topCitations
      .map(
        (c, idx) =>
          `[Nguồn ${idx + 1}: ${c.documentTitle} | ${c.chapterOrLesson} | ${c.pageRef}${
            c.scriptureRefs ? ` | Kinh Thánh: ${c.scriptureRefs}` : ""
          }]\n${c.excerpt}`
      )
      .join("\n\n");

    return {
      citations: topCitations,
      contextText,
      hasSufficientEvidence: topCitations.length > 0,
      scannedApprovedDocs: eligibleDocs.length,
    };
  }
}

