// =============================================================================
// CHURCH EXAM SYSTEM - DOMAIN TYPES & ENUMS
// Covers all 29 core tables and RBAC / QL-01 invariants
// =============================================================================

export type UserStatus = "ACTIVE" | "PENDING" | "SUSPENDED" | "DISABLED";

export type RoleCode =
  | "SUPER_ADMIN"
  | "EDUCATION_ADMIN"
  | "PRIEST_APPROVER"
  | "SENIOR_LEADER_APPROVER"
  | "TEACHER_LEADER"
  | "VIEWER";

export type PermissionAction =
  | "VIEW"
  | "CREATE"
  | "EDIT"
  | "DELETE"
  | "SUBMIT"
  | "APPROVE"
  | "REJECT"
  | "EXPORT"
  | "MANAGE"
  | "RESTORE"
  | "VIEW_AUDIT";

export type ModuleCode =
  | "dashboard"
  | "users"
  | "roles"
  | "classes"
  | "subjects"
  | "curriculum"
  | "questions"
  | "approvals"
  | "blueprints"
  | "exams"
  | "templates"
  | "reports"
  | "audit"
  | "settings"
  | "backup"
  | "ai"
  | "knowledge";

export type ScopeType = "ALL" | "CLASS" | "SUBJECT" | "CONTENT_GROUP";

export type ContentGroup = "DOCTRINE" | "BIBLE" | "THEOLOGY" | "GENERAL";

export type ClassNodeType = "SECTOR" | "CLASS";

export type RecordStatus = "ACTIVE" | "HIDDEN" | "ARCHIVED";

export type QuestionType =
  | "SINGLE_CHOICE"
  | "MULTIPLE_CHOICE"
  | "TRUE_FALSE"
  | "FILL_IN_BLANK"
  | "MATCHING"
  | "SHORT_ESSAY"
  | "LONG_ESSAY"
  | "IMAGE_BASED"
  | "PASSAGE_SCRIPTURE";

export type DifficultyLevel = "REMEMBER" | "UNDERSTAND" | "APPLY" | "ANALYZE";

export type QuestionStatus =
  | "DRAFT"
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "REVISION_REQUIRED"
  | "ARCHIVED";

export type ApprovalAction = "APPROVE" | "REJECT" | "REQUEST_REVISION";

// --- Group A: Users & RBAC ---

export interface UserRecord {
  id: string;
  email: string;
  full_name: string;
  avatar_url: string;
  phone: string;
  status: UserStatus;
  last_login_at: string;
  created_at: string;
  updated_at: string;
  created_by: string;
  updated_by: string;
}

export interface RoleRecord {
  id: string;
  code: RoleCode;
  name: string;
  description: string;
  is_system: boolean;
  status: RecordStatus;
  created_at: string;
  updated_at: string;
}

export interface PermissionRecord {
  id: string;
  code: string; // e.g. "questions:approve"
  module: ModuleCode;
  action: PermissionAction;
  description: string;
  created_at: string;
}

export interface UserRoleRecord {
  id: string;
  user_id: string;
  role_id: string;
  assigned_by: string;
  created_at: string;
}

export interface RolePermissionRecord {
  id: string;
  role_id: string;
  permission_id: string;
  created_at: string;
}

export interface UserScopeRecord {
  id: string;
  user_id: string;
  scope_type: ScopeType;
  scope_id: string; // "*" for ALL, or class_id / subject_id / ContentGroup
  can_approve: boolean;
  created_at: string;
  updated_at: string;
  created_by: string;
}

// --- Group B: Classes & Curriculum ---

export interface ClassRecord {
  id: string;
  code: string;
  name: string;
  node_type: ClassNodeType; // SECTOR (Ngành) or CLASS (Lớp)
  parent_id: string; // "" for SECTOR, sector.id for CLASS
  description: string;
  sort_order: number;
  status: RecordStatus;
  created_at: string;
  updated_at: string;
  created_by: string;
  updated_by: string;
}

export interface SubjectRecord {
  id: string;
  code: string;
  name: string;
  description: string;
  class_ids_json: string; // JSON array of class/sector IDs
  content_group: ContentGroup;
  manager_user_id: string;
  status: RecordStatus;
  created_at: string;
  updated_at: string;
  created_by: string;
  updated_by: string;
}

export interface SchoolYearRecord {
  id: string;
  code: string;
  name: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  status: RecordStatus;
  created_at: string;
  updated_at: string;
  created_by: string;
}

export interface TermRecord {
  id: string;
  school_year_id: string;
  name: string;
  start_date: string;
  end_date: string;
  teacher_assignments_json: string;
  status: RecordStatus;
  created_at: string;
  updated_at: string;
  created_by: string;
}

export interface LessonRecord {
  id: string;
  subject_id: string;
  class_id: string;
  school_year_id: string;
  chapter_name: string;
  lesson_number: number;
  title: string;
  key_points: string;
  scripture_refs: string;
  characters: string;
  events: string;
  objectives: string;
  references_json: string;
  status: RecordStatus;
  created_at: string;
  updated_at: string;
  created_by: string;
  updated_by: string;
}

export interface TopicRecord {
  id: string;
  subject_id: string;
  lesson_id: string;
  code: string;
  name: string;
  description: string;
  content_group: ContentGroup;
  outline_notes: string;
  memorize_points: string;
  status: RecordStatus;
  created_at: string;
  updated_at: string;
  created_by: string;
  updated_by: string;
}

// --- Group D: Exam Blueprints & Matrix ---

export type ExamType = "QUIZ_15" | "MIDTERM" | "FINAL" | "CUSTOM";
export type BlueprintStatus = "DRAFT" | "VALIDATED" | "ARCHIVED";

export interface ExamBlueprintRecord {
  id: string;
  code: string;
  title: string;
  class_id: string;
  subject_id: string;
  school_year_id: string;
  term_id: string;
  exam_type: ExamType;
  total_questions: number;
  total_points: number;
  duration_minutes: number;
  outline_summary_json: string;
  status: BlueprintStatus;
  created_at: string;
  updated_at: string;
  created_by: string;
  updated_by: string;
}

export interface ExamBlueprintItemRecord {
  id: string;
  blueprint_id: string;
  topic_id: string;
  lesson_id: string;
  difficulty_level: DifficultyLevel;
  question_type: QuestionType | "ANY";
  question_count: number;
  points_per_question: number;
  total_points: number;
  created_at: string;
  updated_at: string;
}

export type ExamSelectionMode = "AUTO" | "MANUAL" | "HYBRID";
export type ExamStatus = "DRAFT" | "VALIDATED" | "LOCKED" | "ARCHIVED";

export interface ExamRecord {
  id: string;
  code: string;
  title: string;
  class_id: string;
  subject_id: string;
  school_year_id: string;
  term_id: string;
  blueprint_id: string;
  template_id: string;
  exam_type: ExamType;
  exam_date: string;
  duration_minutes: number;
  total_points: number;
  selection_mode: ExamSelectionMode;
  avoid_recent_reuse: boolean;
  status: ExamStatus;
  current_version_id: string;
  created_at: string;
  updated_at: string;
  created_by: string;
  updated_by: string;
}

export interface ExamVersionRecord {
  id: string;
  exam_id: string;
  version_number: number;
  exam_code: string; // "001", "002", "003"...
  header_config_json: string;
  blueprint_snapshot_json: string;
  validation_report_json: string;
  is_locked: boolean;
  created_at: string;
  created_by: string;
}

export interface FrozenQuestionOption {
  option_key: string;
  content_html: string;
  match_target_text: string;
  is_correct: boolean;
}

export interface FrozenQuestionSnapshot {
  source_code: string;
  source_version_number: number;
  question_type: QuestionType;
  difficulty_level: DifficultyLevel;
  topic_id: string;
  stem_html: string;
  passage_text: string;
  scripture_citation: string;
  options: FrozenQuestionOption[];
  correct_keys: string[];
  answer_key_text: string;
  explanation_html: string;
  rubric_text: string;
  attachment_ids: string[];
  source_lesson_ids?: string[];
}

export interface ExamQuestionRecord {
  id: string;
  exam_version_id: string;
  source_question_id: string;
  source_question_version_id: string;
  order_index: number;
  section_title: string;
  points: number;
  question_snapshot_json: string;
  created_at: string;
}

// --- Group C: Questions, Versions & QL-01 Approvals ---

export interface QuestionRecord {
  id: string;
  code: string;
  class_id: string;
  subject_id: string;
  lesson_id: string;
  topic_id: string;
  content_group: ContentGroup;
  question_type: QuestionType;
  difficulty_level: DifficultyLevel;
  status: QuestionStatus;
  current_version_id: string;
  approved_version_id: string;
  content_hash: string;
  usage_count: number;
  last_used_at: string;
  created_at: string;
  updated_at: string;
  created_by: string;
  updated_by: string;
}

export interface QuestionVersionRecord {
  id: string;
  question_id: string;
  version_number: number;
  stem_html: string;
  passage_text: string;
  scripture_citation: string;
  answer_key_json: string;
  explanation_html: string;
  rubric_json: string;
  suggested_points: number;
  source_reference: string;
  notes: string;
  attachment_ids_json: string;
  version_status: QuestionStatus | "SUPERSEDED";
  created_at: string;
  created_by: string;
}

export interface QuestionOptionRecord {
  id: string;
  question_version_id: string;
  option_key: string;
  content_html: string;
  match_target_text: string;
  is_correct: boolean;
  sort_order: number;
  attachment_id: string;
  created_at: string;
}

export interface QuestionSubmissionRecord {
  id: string;
  question_id: string;
  question_version_id: string;
  policy_id: string;
  submitted_by: string;
  submitted_at: string;
  current_step: number;
  required_steps: number;
  status: "PENDING" | "APPROVED" | "REJECTED" | "REVISION_REQUIRED" | "CANCELLED";
  batch_import_id: string;
  updated_at: string;
}

export interface QuestionApprovalRecord {
  id: string;
  submission_id: string;
  question_id: string;
  question_version_id: string;
  step_number: number;
  submitted_by: string;
  reviewer_id: string;
  action: ApprovalAction;
  reason: string;
  status_before: string;
  status_after: string;
  ai_review_snapshot_json: string;
  created_at: string;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  type: string;
  title: string;
  message: string;
  link_url: string;
  is_read: boolean;
  created_at: string;
}

// --- Group C: Approval Policies (seeded in Phase 1, used in Phase 2+) ---

export interface ApprovalPolicyRecord {
  id: string;
  name: string;
  content_group: ContentGroup;
  class_id: string;
  subject_id: string;
  step1_role_codes_json: string;
  requires_priest_step2: boolean;
  allow_priest_direct_approve: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  updated_by: string;
}

// --- Group E: Audit & Settings ---

export interface ActivityLogRecord {
  id: string;
  user_id: string;
  user_email: string;
  action: string;
  entity_type: string;
  entity_id: string;
  changes_json: string;
  metadata_json: string;
  created_at: string;
}

export interface SystemSettingRecord {
  id: string;
  key: string;
  value_json: string;
  category: "GENERAL" | "AUTH" | "APPROVAL" | "EXAM" | "AI" | "BACKUP";
  description: string;
  updated_at: string;
  updated_by: string;
}

export interface QuestionLessonRecord {
  id: string;
  question_id: string;
  lesson_id: string;
  class_id: string;
  created_at: string;
  created_by: string;
}

export interface ImportBatchRecord {
  id: string;
  file_name: string;
  imported_by: string;
  total_rows: number;
  valid_rows: number;
  imported_rows: number;
  error_rows: number;
  mode: "VALID_ONLY" | "ALL_OR_NOTHING";
  status: "COMPLETED" | "PARTIAL" | "FAILED";
  idempotency_key: string;
  summary_json: string;
  created_at: string;
}

export type LessonMigrationStatus =
  | "OK"
  | "NEEDS_LESSON_ASSIGNMENT"
  | "NEEDS_DATA_REVIEW";

// --- Auth & Authorization Context ---

export interface ActorContext {
  user: UserRecord;
  roles: RoleCode[];
  permissions: Set<string>; // "module:action"
  scopes: UserScopeRecord[];
}

