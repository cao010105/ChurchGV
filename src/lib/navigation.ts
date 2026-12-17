import type { ModuleCode, PermissionAction } from "@/types/domain";

export interface NavItem {
  id: string;
  label: string;
  href: string;
  group: "Chung" | "Câu hỏi & Phê duyệt" | "Chương trình" | "Đề thi" | "Quản trị";
  module: ModuleCode;
  action: PermissionAction;
  phase: 1 | 2 | 3 | 4 | 5 | 6;
}

export const SIDEBAR_ITEMS: NavItem[] = [
  {
    id: "overview",
    label: "Tổng quan",
    href: "/",
    group: "Chung",
    module: "dashboard",
    action: "VIEW",
    phase: 1,
  },
  {
    id: "ai-center",
    label: "Trung tâm AI",
    href: "/ai-center",
    group: "Chung",
    module: "ai",
    action: "VIEW",
    phase: 1,
  },
  {
    id: "questions",
    label: "Ngân hàng câu hỏi",
    href: "/questions",
    group: "Câu hỏi & Phê duyệt",
    module: "questions",
    action: "VIEW",
    phase: 2,
  },
  {
    id: "my-questions",
    label: "Câu hỏi của tôi",
    href: "/my-questions",
    group: "Câu hỏi & Phê duyệt",
    module: "questions",
    action: "CREATE",
    phase: 2,
  },
  {
    id: "approvals",
    label: "Phê duyệt câu hỏi",
    href: "/approvals",
    group: "Câu hỏi & Phê duyệt",
    module: "approvals",
    action: "VIEW",
    phase: 2,
  },
  {
    id: "classes",
    label: "Ngành & Lớp học",
    href: "/classes",
    group: "Chương trình",
    module: "classes",
    action: "VIEW",
    phase: 1,
  },
  {
    id: "subjects",
    label: "Môn học",
    href: "/subjects",
    group: "Chương trình",
    module: "subjects",
    action: "VIEW",
    phase: 1,
  },
  {
    id: "curriculum",
    label: "Chương trình học",
    href: "/curriculum",
    group: "Chương trình",
    module: "curriculum",
    action: "VIEW",
    phase: 3,
  },
  {
    id: "outlines",
    label: "Đề cương",
    href: "/outlines",
    group: "Đề thi",
    module: "blueprints",
    action: "VIEW",
    phase: 3,
  },
  {
    id: "blueprints",
    label: "Ma trận đề thi",
    href: "/blueprints",
    group: "Đề thi",
    module: "blueprints",
    action: "VIEW",
    phase: 3,
  },
  {
    id: "exams-create",
    label: "Tạo đề thi",
    href: "/exams/create",
    group: "Đề thi",
    module: "exams",
    action: "CREATE",
    phase: 4,
  },
  {
    id: "exams",
    label: "Quản lý đề thi",
    href: "/exams",
    group: "Đề thi",
    module: "exams",
    action: "VIEW",
    phase: 4,
  },
  {
    id: "reports",
    label: "Báo cáo",
    href: "/reports",
    group: "Quản trị",
    module: "reports",
    action: "VIEW",
    phase: 6,
  },
  {
    id: "audit-logs",
    label: "Nhật ký hệ thống",
    href: "/audit-logs",
    group: "Quản trị",
    module: "audit",
    action: "VIEW_AUDIT",
    phase: 1,
  },
  {
    id: "admin",
    label: "Quản trị tài khoản",
    href: "/admin",
    group: "Quản trị",
    module: "users",
    action: "VIEW",
    phase: 1,
  },
  {
    id: "settings",
    label: "Cài đặt",
    href: "/settings",
    group: "Quản trị",
    module: "settings",
    action: "VIEW",
    phase: 1,
  },
];

