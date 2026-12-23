import { createId, nowIso } from "@/lib/utils";
import type { AiAgentCode } from "./types";

export type AiErrorCode =
  | "AUTH_ERROR"
  | "PERMISSION_ERROR"
  | "INVALID_MODEL"
  | "INVALID_API_KEY"
  | "PROVIDER_ERROR"
  | "RATE_LIMIT_ERROR"
  | "QUOTA_EXCEEDED"
  | "TIMEOUT_ERROR"
  | "INVALID_REQUEST"
  | "INVALID_RESPONSE"
  | "JSON_PARSE_ERROR"
  | "DATABASE_ERROR"
  | "DOCUMENT_PROCESSING_ERROR"
  | "UNKNOWN_ERROR";

export interface AiErrorDetails {
  code: AiErrorCode;
  message: string;
  timestamp: string;
  agentCode?: AiAgentCode;
  model?: string;
  requestId: string;
  retryable: boolean;
  guidance: string;
  httpStatus?: number;
}

export class AiServiceError extends Error {
  readonly details: AiErrorDetails;

  constructor(
    code: AiErrorCode,
    message: string,
    options?: {
      agentCode?: AiAgentCode;
      model?: string;
      requestId?: string;
      retryable?: boolean;
      guidance?: string;
      httpStatus?: number;
    }
  ) {
    super(message);
    this.name = "AiServiceError";
    this.details = {
      code,
      message,
      timestamp: nowIso(),
      agentCode: options?.agentCode,
      model: options?.model,
      requestId: options?.requestId ?? createId("aireq"),
      retryable: options?.retryable ?? false,
      guidance:
        options?.guidance ??
        "Vui lòng thử lại hoặc kiểm tra cấu hình AI trong Trung tâm AI.",
      httpStatus: options?.httpStatus ?? 500,
    };
  }
}

export function classifyAiError(
  err: unknown,
  context?: { agentCode?: AiAgentCode; model?: string; requestId?: string }
): AiServiceError {
  if (err instanceof AiServiceError) {
    return err;
  }

  const msg = err instanceof Error ? err.message : String(err ?? "");
  const lower = msg.toLowerCase();

  if (lower.includes("401") || lower.includes("403") || lower.includes("api key")) {
    return new AiServiceError(
      "INVALID_API_KEY",
      "Khóa Gemini API không hợp lệ hoặc không có quyền truy cập.",
      {
        ...context,
        retryable: false,
        httpStatus: 502,
        guidance: "Kiểm tra lại biến môi trường GOOGLE_GENERATIVE_AI_API_KEY trên máy chủ.",
      }
    );
  }
  if (lower.includes("404") || lower.includes("model")) {
    return new AiServiceError(
      "INVALID_MODEL",
      "Mô hình AI được cấu hình không tồn tại hoặc không khả dụng.",
      {
        ...context,
        retryable: false,
        httpStatus: 400,
        guidance: "Chọn mô hình hợp lệ (khuyên dùng gemini-2.5-flash) trong Cấu hình AI.",
      }
    );
  }
  if (lower.includes("429") || lower.includes("rate limit")) {
    return new AiServiceError(
      "RATE_LIMIT_ERROR",
      "API AI đang chạm giới hạn tần suất gọi (429).",
      {
        ...context,
        retryable: true,
        httpStatus: 429,
        guidance: "Đợi vài giây rồi thử lại.",
      }
    );
  }
  if (lower.includes("quota") || lower.includes("hạn mức")) {
    return new AiServiceError(
      "QUOTA_EXCEEDED",
      msg || "Đã đạt hạn mức sử dụng AI.",
      {
        ...context,
        retryable: false,
        httpStatus: 429,
        guidance: "Liên hệ Quản trị viên để điều chỉnh hạn mức chi phí hoặc lượt dùng.",
      }
    );
  }
  if (lower.includes("timeout") || lower.includes("504") || lower.includes("abort")) {
    return new AiServiceError(
      "TIMEOUT_ERROR",
      "Yêu cầu AI quá thời gian chờ (Timeout).",
      {
        ...context,
        retryable: true,
        httpStatus: 504,
        guidance: "Thử giảm độ dài yêu cầu hoặc thử lại sau ít phút.",
      }
    );
  }
  if (lower.includes("json") || lower.includes("parse")) {
    return new AiServiceError(
      "JSON_PARSE_ERROR",
      "Mô hình AI trả về dữ liệu không đúng định dạng JSON chuẩn.",
      {
        ...context,
        retryable: true,
        httpStatus: 502,
        guidance: "Bấm thử lại để AI sinh lại cấu trúc hợp lệ.",
      }
    );
  }
  if (lower.includes("503") || lower.includes("500") || lower.includes("502") || lower.includes("quá tải")) {
    return new AiServiceError(
      "PROVIDER_ERROR",
      msg || "Máy chủ nhà cung cấp AI đang quá tải tạm thời.",
      {
        ...context,
        retryable: true,
        httpStatus: 503,
        guidance: "Thử lại sau vài giây.",
      }
    );
  }

  return new AiServiceError(
    "UNKNOWN_ERROR",
    msg || "Tác vụ AI gặp lỗi không xác định.",
    {
      ...context,
      retryable: false,
      httpStatus: 500,
    }
  );
}

