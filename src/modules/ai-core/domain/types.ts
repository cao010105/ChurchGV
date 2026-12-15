export type AiAgentCode =
  | "QUESTION_CREATOR"
  | "QUESTION_REVIEWER"
  | "DUPLICATE_CLASSIFIER"
  | "BIBLE_KNOWLEDGE"
  | "DOCUMENT_READER"
  | "EXAM_BUILDER"
  | "ANALYTICS"
  | "LEARNING_ASSISTANT";

export type AiJobStatus =
  | "QUEUED"
  | "PROCESSING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export type AiPromptStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";

export type AiReviewStatus =
  | "PASS"
  | "WARNING"
  | "FAIL"
  | "NEEDS_HUMAN_REVIEW";

export type AiFeedbackRating =
  | "ACCURATE"
  | "INACCURATE"
  | "MISSING_SOURCE"
  | "WRONG_ANSWER"
  | "INAPPROPRIATE"
  | "NEEDS_IMPROVEMENT"
  | "OTHER";

export interface AiAgentMeta {
  code: AiAgentCode;
  name: string;
  description: string;
  phase: number;
  ready: boolean;
}

export const AI_AGENTS_CATALOG: readonly AiAgentMeta[] = [
  {
    code: "QUESTION_CREATOR",
    name: "Trợ lý Tạo Câu hỏi",
    description: "Soạn câu hỏi thi kèm đáp án, giải thích và nguồn theo Ngành → Lớp → Chủ đề (lưu nháp).",
    phase: 2,
    ready: true,
  },
  {
    code: "QUESTION_REVIEWER",
    name: "Trợ lý Kiểm tra Câu hỏi",
    description: "Đánh giá 8 tiêu chí chất lượng câu hỏi trước khi gửi phê duyệt QL-01.",
    phase: 2,
    ready: true,
  },
  {
    code: "DUPLICATE_CLASSIFIER",
    name: "Trợ lý Phát hiện Trùng & Phân loại",
    description: "Phát hiện câu hỏi trùng nội dung/ngữ nghĩa và gợi ý phân loại Ngành, Lớp, Chủ đề.",
    phase: 2,
    ready: true,
  },
  {
    code: "BIBLE_KNOWLEDGE",
    name: "Trợ lý Kinh Thánh & Giáo lý",
    description: "Tra cứu, đối chiếu Kinh Thánh và tài liệu Hội Thánh có trích dẫn nguồn bắt buộc.",
    phase: 3,
    ready: true,
  },
  {
    code: "DOCUMENT_READER",
    name: "Trợ lý Đọc Tài liệu",
    description: "Đọc PDF, Word, ảnh scan và tách đoạn đưa vào Kho Tri thức Hội Thánh.",
    phase: 3,
    ready: true,
  },
  {
    code: "EXAM_BUILDER",
    name: "Trợ lý Xây dựng Đề thi",
    description: "Gợi ý ma trận cân đối và chọn câu hỏi duy nhất từ kho đã phê duyệt.",
    phase: 4,
    ready: true,
  },
  {
    code: "ANALYTICS",
    name: "Trợ lý Phân tích & Báo cáo",
    description: "Phân tích lỗ hổng ngân hàng câu hỏi và chất lượng đề thi có minh chứng số liệu.",
    phase: 5,
    ready: true,
  },
  {
    code: "LEARNING_ASSISTANT",
    name: "Trợ lý Giảng dạy & Ôn tập",
    description: "Tóm tắt bài học, tạo tài liệu ôn tập, thẻ ghi nhớ và gợi ý sinh hoạt lớp.",
    phase: 5,
    ready: true,
  },
];

export const AI_AGENT_LABELS: Record<AiAgentCode, string> = Object.fromEntries(
  AI_AGENTS_CATALOG.map((a) => [a.code, a.name])
) as Record<AiAgentCode, string>;

export const AI_JOB_STATUS_LABELS: Record<AiJobStatus, string> = {
  QUEUED: "Đang chờ xử lý",
  PROCESSING: "Đang xử lý",
  COMPLETED: "Hoàn thành",
  FAILED: "Thất bại",
  CANCELLED: "Đã hủy",
};

export const AI_FEEDBACK_LABELS: Record<AiFeedbackRating, string> = {
  ACCURATE: "Chính xác",
  INACCURATE: "Chưa chính xác",
  MISSING_SOURCE: "Thiếu nguồn tham khảo",
  WRONG_ANSWER: "Sai đáp án",
  INAPPROPRIATE: "Không phù hợp",
  NEEDS_IMPROVEMENT: "Cần cải thiện",
  OTHER: "Khác",
};

export interface AiConfigRecord {
  id: string;
  key: string;
  value_json: string;
  category: string;
  description: string;
  updated_at: string;
  updated_by: string;
}

export interface AiRuntimeSettings {
  provider: string;
  model: string;
  dailyCostLimitUsd: number;
  monthlyCostLimitUsd: number;
  dailyRequestsPerUser: number;
  enabledAgents: Record<AiAgentCode, boolean>;
}

export interface AiPromptRecord {
  id: string;
  agent_code: AiAgentCode;
  version: number;
  name: string;
  system_instruction: string;
  agent_instruction: string;
  status: AiPromptStatus;
  test_notes: string;
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
}

export interface AiJobRecord {
  id: string;
  idempotency_key: string;
  agent_code: AiAgentCode;
  task_type: string;
  user_id: string;
  user_email: string;
  status: AiJobStatus;
  progress: number;
  retry_count: number;
  input_summary: string;
  error_message: string;
  provider: string;
  model: string;
  started_at: string;
  completed_at: string;
  created_at: string;
  updated_at: string;
}

export interface AiResultRecord {
  id: string;
  job_id: string;
  agent_code: AiAgentCode;
  result_json: string;
  citations_json: string;
  validation_passed: boolean;
  created_at: string;
}

export interface AiUsageLogRecord {
  id: string;
  job_id: string;
  user_id: string;
  user_email: string;
  agent_code: AiAgentCode;
  provider: string;
  model: string;
  input_tokens: number;
  output_tokens: number;
  estimated_cost_usd: number;
  latency_ms: number;
  created_at: string;
}

export interface AiAuditLogRecord {
  id: string;
  job_id: string;
  user_id: string;
  user_email: string;
  agent_code: AiAgentCode;
  action: string;
  status: "SUCCESS" | "BLOCKED" | "FAILED";
  sources_json: string;
  write_action: string;
  error_message: string;
  created_at: string;
}

export interface AiFeedbackRecord {
  id: string;
  job_id: string;
  agent_code: AiAgentCode;
  rating: AiFeedbackRating;
  comment: string;
  user_id: string;
  user_email: string;
  created_at: string;
}

export interface LlmGenerateRequest {
  systemInstruction: string;
  userPrompt: string;
  model?: string;
  responseMimeType?: "application/json" | "text/plain";
  temperature?: number;
  timeoutMs?: number;
}

export interface LlmGenerateResponse {
  provider: string;
  model: string;
  text: string;
  inputTokens: number;
  outputTokens: number;
  latencyMs: number;
}

export interface ILlmProvider {
  readonly name: string;
  generate(req: LlmGenerateRequest): Promise<LlmGenerateResponse>;
}

