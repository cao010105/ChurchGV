// =============================================================================
// SHARED APPLICATION CONSTANTS (Eliminates magic strings & magic numbers)
// =============================================================================

export const APP_DEFAULTS = {
  APP_NAME: "CHURCH GV",
  CHURCH_NAME: "Ban Giáo Lý Giáo Xứ",
  EXAM_INSTRUCTIONS: "Thí sinh đọc kỹ đề và làm bài nghiêm túc.",
  EXAM_DURATION_MINUTES: 45,
  EXAM_TOTAL_POINTS: 10,
  POINTS_TOLERANCE: 0.05,
  MAX_IMPORT_FILE_BYTES: 10 * 1024 * 1024, // 10MB
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
  SHEETS_CACHE_TTL_MS: 30_000,
  SHEETS_MAX_RETRIES: 3,
} as const;

export const IMMUTABLE_SHEETS = new Set([
  "ActivityLogs",
  "QuestionApprovals",
  "AI_Audit_Logs",
  "ApprovalEscalations",
]);

