export const maxDuration = 60;

import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { AiDocumentReaderAgent } from "@/modules/ai-core/agents/document-reader-agent";
import type {
  DocumentAccessScope,
  KnowledgeCategory,
} from "@/modules/ai-core/knowledge/knowledge-repositories";

const CATEGORY_ENUM = z.enum([
  "BIBLE_KNOWLEDGE",
  "CHURCH_CURRICULUM",
  "OFFICIAL_LESSONS",
  "THEOLOGY_DOCUMENTS",
  "TEACHING_MATERIALS",
  "TRAINING_MATERIALS",
  "APPROVED_QUESTIONS",
  "OTHER_APPROVED",
]);

const SCOPE_ENUM = z.enum(["ALL", "CLASS", "ADMIN_ONLY"]);

const jsonIngestSchema = z.object({
  title: z.string().min(2, "Vui lòng nhập tên tài liệu."),
  fileName: z.string().default("tai-lieu.txt"),
  category: CATEGORY_ENUM.default("CHURCH_CURRICULUM"),
  accessScope: SCOPE_ENUM.default("ALL"),
  departmentId: z.string().optional(),
  classId: z.string().optional(),
  subjectId: z.string().optional(),
  sourceInfo: z.string().optional(),
  rawText: z.string().min(10, "Nội dung tài liệu tối thiểu 10 ký tự."),
});

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const contentType = req.headers.get("content-type") ?? "";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file") as File | null;
      const title = String(form.get("title") ?? "").trim();
      const rawText = String(form.get("rawText") ?? "").trim();
      const category = CATEGORY_ENUM.parse(
        String(form.get("category") ?? "CHURCH_CURRICULUM")
      ) as KnowledgeCategory;
      const accessScope = SCOPE_ENUM.parse(
        String(form.get("accessScope") ?? "ALL")
      ) as DocumentAccessScope;
      const departmentId = String(form.get("departmentId") ?? "").trim() || undefined;
      const classId = String(form.get("classId") ?? "").trim() || undefined;
      const subjectId = String(form.get("subjectId") ?? "").trim() || undefined;
      const sourceInfo = String(form.get("sourceInfo") ?? "").trim() || undefined;

      const buffer = file ? Buffer.from(await file.arrayBuffer()) : undefined;
      const fileName = file?.name || "tai-lieu.txt";
      const mimeType = file?.type || "text/plain";

      const result = await AiDocumentReaderAgent.ingestDocument(actor, {
        title: title || fileName,
        fileName,
        mimeType,
        category,
        accessScope,
        departmentId,
        classId,
        subjectId,
        sourceInfo,
        buffer,
        rawText: rawText || undefined,
      });

      return NextResponse.json({ result }, { status: 201 });
    }

    const body = jsonIngestSchema.parse(await req.json());
    const result = await AiDocumentReaderAgent.ingestDocument(actor, {
      title: body.title,
      fileName: body.fileName,
      mimeType: "text/plain",
      category: body.category,
      accessScope: body.accessScope,
      departmentId: body.departmentId,
      classId: body.classId,
      subjectId: body.subjectId,
      sourceInfo: body.sourceInfo,
      rawText: body.rawText,
    });

    return NextResponse.json({ result }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

