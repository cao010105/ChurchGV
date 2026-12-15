import zlib from "zlib";
import { normalizeVietnameseText } from "../agents/duplicate-classifier-agent";

export interface ParsedChunkDraft {
  chunkIndex: number;
  chapterOrLesson: string;
  pageRef: string;
  scriptureRefs: string[];
  contentText: string;
  keywords: string[];
}

export interface ParsedDocumentOutput {
  docType: string;
  extractedText: string;
  detectedHeadings: string[];
  detectedScriptureRefs: string[];
  summary: string;
  chunks: ParsedChunkDraft[];
}

const SCRIPTURE_REGEX =
  /\b(Mt|Mc|Lc|Ga|Cv|Rm|1\s*Cr|2\s*Cr|Gl|Ep|Pl|Cl|1\s*Tx|2\s*Tx|Dt|Gc|1\s*Pr|2\s*Pr|1\s*Ga|Kh|St|Xh|Tv|Cn|Is|Gr|Ed|Dn)\s*\d+\s*[,:]\s*\d+(?:-\d+)?/gi;

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

/**
 * Extracts plain text from a DOCX (OOXML ZIP) buffer using Node's built-in zlib
 * (zero heavy native dependencies, 100% compatible with Vercel Serverless).
 */
export function extractTextFromDocxBuffer(buffer: Buffer): string {
  // Locate ZIP local file headers (PK\x03\x04) for word/document.xml
  let offset = 0;
  while (offset + 30 < buffer.length) {
    if (
      buffer[offset] === 0x50 &&
      buffer[offset + 1] === 0x4b &&
      buffer[offset + 2] === 0x03 &&
      buffer[offset + 3] === 0x04
    ) {
      const compressionMethod = buffer.readUInt16LE(offset + 8);
      const compressedSize = buffer.readUInt32LE(offset + 18);
      const fileNameLength = buffer.readUInt16LE(offset + 26);
      const extraLength = buffer.readUInt16LE(offset + 28);
      const nameStart = offset + 30;
      const fileName = buffer.toString("utf8", nameStart, nameStart + fileNameLength);
      const dataStart = nameStart + fileNameLength + extraLength;

      if (fileName === "word/document.xml") {
        let xml = "";
        if (compressionMethod === 0) {
          xml = buffer.toString("utf8", dataStart, dataStart + compressedSize);
        } else if (compressionMethod === 8) {
          const slice =
            compressedSize > 0
              ? buffer.subarray(dataStart, dataStart + compressedSize)
              : buffer.subarray(dataStart);
          xml = zlib.inflateRawSync(slice).toString("utf8");
        }

        const paragraphs = xml.split(/<\/w:p>/i).map((p) => {
          const texts = Array.from(p.matchAll(/<w:t[^>]*>([\s\S]*?)<\/w:t>/gi)).map(
            (m) => decodeXmlEntities(m[1])
          );
          return texts.join("").trim();
        });
        return paragraphs.filter(Boolean).join("\n");
      }

      offset = dataStart + Math.max(compressedSize, 1);
    } else {
      offset += 1;
    }
  }
  return "";
}

/**
 * Extracts text content from text-based PDF buffers (supports uncompressed BT..ET
 * text blocks and FlateDecode streams). For scanned image PDFs, callers can provide
 * OCR text or use Gemini Vision OCR.
 */
export function extractTextFromPdfBuffer(buffer: Buffer): string {
  const raw = buffer.toString("latin1");
  const pieces: string[] = [];

  // 1. Extract literal strings inside PDF text blocks BT ... ET
  const extractFromTextStream = (streamContent: string) => {
    const btBlocks = streamContent.match(/BT[\s\S]*?ET/g) ?? [];
    for (const block of btBlocks) {
      const literals = Array.from(block.matchAll(/\(([^()\\]*(?:\\.[^()\\]*)*)\)/g)).map(
        (m) =>
          m[1]
            .replace(/\\n/g, "\n")
            .replace(/\\r/g, " ")
            .replace(/\\t/g, " ")
            .replace(/\\\(/g, "(")
            .replace(/\\\)/g, ")")
            .replace(/\\\\/g, "\\")
      );
      if (literals.length > 0) {
        pieces.push(literals.join(" "));
      }
    }
  };

  extractFromTextStream(raw);

  // 2. Also decompress FlateDecode streams if present
  let searchPos = 0;
  while (searchPos < buffer.length) {
    const streamIdx = buffer.indexOf("stream", searchPos, "latin1");
    if (streamIdx === -1) break;
    let dataStart = streamIdx + 6;
    if (buffer[dataStart] === 0x0d && buffer[dataStart + 1] === 0x0a) dataStart += 2;
    else if (buffer[dataStart] === 0x0a) dataStart += 1;

    const endIdx = buffer.indexOf("endstream", dataStart, "latin1");
    if (endIdx === -1) break;

    const candidate = buffer.subarray(dataStart, endIdx);
    try {
      const inflated = zlib.inflateSync(candidate).toString("utf8");
      extractFromTextStream(inflated);
    } catch {
      // Non-Flate or image stream — skip safely
    }
    searchPos = endIdx + 9;
  }

  return pieces
    .join("\n")
    .replace(/\s+\n/g, "\n")
    .trim();
}

export function extractKeywords(text: string, limit = 16): string[] {
  const stopWords = new Set([
    "cua",
    "va",
    "la",
    "cho",
    "trong",
    "nhung",
    "cac",
    "duoc",
    "khong",
    "mot",
    "voi",
    "khi",
    "den",
    "nay",
    "nguoi",
    "theo",
    "hay",
    "nhu",
    "tai",
    "ve",
    "tu",
  ]);
  const counts = new Map<string, number>();
  for (const token of normalizeVietnameseText(text).split(" ")) {
    if (token.length < 3 || stopWords.has(token)) continue;
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([w]) => w);
}

export function parseAndChunkDocument(input: {
  fileName: string;
  mimeType: string;
  buffer?: Buffer;
  rawText?: string;
}): ParsedDocumentOutput {
  const lower = input.fileName.toLowerCase();
  let docType = "TXT";
  let extractedText = input.rawText?.trim() ?? "";

  if (!extractedText && input.buffer) {
    if (lower.endsWith(".docx") || input.mimeType.includes("wordprocessingml")) {
      docType = "DOCX";
      extractedText = extractTextFromDocxBuffer(input.buffer);
    } else if (lower.endsWith(".pdf") || input.mimeType === "application/pdf") {
      docType = "PDF";
      extractedText = extractTextFromPdfBuffer(input.buffer);
    } else if (
      lower.endsWith(".jpg") ||
      lower.endsWith(".jpeg") ||
      lower.endsWith(".png") ||
      input.mimeType.startsWith("image/")
    ) {
      docType = lower.endsWith(".png") ? "PNG" : "JPG";
      extractedText = "";
    } else {
      docType = "TXT";
      extractedText = input.buffer.toString("utf8").trim();
    }
  } else {
    if (lower.endsWith(".docx")) docType = "DOCX";
    else if (lower.endsWith(".pdf")) docType = "PDF";
    else if (lower.endsWith(".pptx")) docType = "PPTX";
    else if (lower.endsWith(".png")) docType = "PNG";
    else if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) docType = "JPG";
  }

  const lines = extractedText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const detectedHeadings = lines
    .filter((l) => /^(chương|bài|phần|mục|chủ đề)\s+\d+/i.test(l) || (l.length <= 80 && l === l.toUpperCase() && l.length >= 6))
    .slice(0, 20);

  const allRefs = Array.from(
    new Set(Array.from(extractedText.matchAll(SCRIPTURE_REGEX)).map((m) => m[0].trim()))
  );

  // Chunking (target ~900 chars per chunk, preserving headings)
  const chunks: ParsedChunkDraft[] = [];
  let currentHeading = detectedHeadings[0] ?? "Nội dung chính";
  let bufferLines: string[] = [];
  let currentLen = 0;

  const flushChunk = () => {
    const content = bufferLines.join("\n").trim();
    if (!content) return;
    const refs = Array.from(
      new Set(Array.from(content.matchAll(SCRIPTURE_REGEX)).map((m) => m[0].trim()))
    );
    chunks.push({
      chunkIndex: chunks.length + 1,
      chapterOrLesson: currentHeading,
      pageRef: `Đoạn ${chunks.length + 1}`,
      scriptureRefs: refs,
      contentText: content,
      keywords: extractKeywords(content),
    });
    bufferLines = [];
    currentLen = 0;
  };

  for (const line of lines) {
    if (/^(chương|bài|phần|chủ đề)\s+\d+/i.test(line)) {
      if (currentLen >= 250) flushChunk();
      currentHeading = line.slice(0, 100);
    }
    if (currentLen + line.length > 950 && bufferLines.length > 0) {
      flushChunk();
    }
    bufferLines.push(line);
    currentLen += line.length + 1;
  }
  flushChunk();

  const summary =
    lines.slice(0, 3).join(" ").slice(0, 300) ||
    `Tài liệu ${input.fileName} (${chunks.length} đoạn trích).`;

  return {
    docType,
    extractedText,
    detectedHeadings,
    detectedScriptureRefs: allRefs,
    summary,
    chunks,
  };
}

