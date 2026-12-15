import { z } from "zod";

export const userStatusSchema = z.enum([
  "ACTIVE",
  "PENDING",
  "SUSPENDED",
  "DISABLED",
]);

export const roleCodeSchema = z.enum([
  "SUPER_ADMIN",
  "EDUCATION_ADMIN",
  "PRIEST_APPROVER",
  "SENIOR_LEADER_APPROVER",
  "TEACHER_LEADER",
  "VIEWER",
]);

export const scopeInputSchema = z.object({
  scope_type: z.enum(["ALL", "CLASS", "SUBJECT", "CONTENT_GROUP"]),
  scope_id: z.string().min(1, "Mã phạm vi không được để trống"),
  can_approve: z.boolean().optional().default(false),
});

export const createUserSchema = z.object({
  email: z.string().email("Email Google không hợp lệ"),
  full_name: z.string().min(2, "Họ và tên tối thiểu 2 ký tự").max(120),
  phone: z.string().max(30).optional().default(""),
  status: userStatusSchema.optional().default("ACTIVE"),
  roles: z.array(roleCodeSchema).min(1, "Phải chọn ít nhất một vai trò"),
  scopes: z.array(scopeInputSchema).optional().default([]),
});

export const updateUserAdminSchema = z.object({
  full_name: z.string().min(2).max(120).optional(),
  phone: z.string().max(30).optional(),
  status: userStatusSchema.optional(),
  roles: z.array(roleCodeSchema).min(1).optional(),
  scopes: z.array(scopeInputSchema).optional(),
});

/**
 * Self-profile update intentionally EXCLUDES email, status, roles, and scopes.
 */
export const updateOwnProfileSchema = z.object({
  full_name: z.string().min(2, "Họ và tên tối thiểu 2 ký tự").max(120),
  phone: z.string().max(30).optional().default(""),
});

export const createClassSchema = z.object({
  code: z
    .string()
    .min(2, "Mã tối thiểu 2 ký tự")
    .max(32)
    .regex(/^[A-Za-z0-9_-]+$/, "Mã chỉ gồm chữ cái không dấu, số, gạch ngang hoặc gạch dưới"),
  name: z.string().min(2, "Tên tối thiểu 2 ký tự").max(120),
  node_type: z.enum(["SECTOR", "CLASS"]),
  parent_id: z.string().optional().default(""),
  description: z.string().max(500).optional().default(""),
  sort_order: z.coerce.number().int().min(0).max(9999).optional(),
});

export const updateClassSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  parent_id: z.string().optional(),
  description: z.string().max(500).optional(),
  sort_order: z.coerce.number().int().min(0).max(9999).optional(),
  status: z.enum(["ACTIVE", "HIDDEN", "ARCHIVED"]).optional(),
});

export const contentGroupSchema = z.enum([
  "DOCTRINE",
  "BIBLE",
  "THEOLOGY",
  "GENERAL",
]);

export const createSubjectSchema = z.object({
  code: z
    .string()
    .min(2, "Mã môn tối thiểu 2 ký tự")
    .max(32)
    .regex(/^[A-Za-z0-9_-]+$/, "Mã môn chỉ gồm chữ cái không dấu, số, gạch ngang hoặc gạch dưới"),
  name: z.string().min(2, "Tên môn học tối thiểu 2 ký tự").max(150),
  description: z.string().max(1000).optional().default(""),
  class_ids: z.array(z.string()).default([]),
  content_group: contentGroupSchema.default("GENERAL"),
  manager_user_id: z.string().optional().default(""),
});

export const updateSubjectSchema = z.object({
  name: z.string().min(2).max(150).optional(),
  description: z.string().max(1000).optional(),
  class_ids: z.array(z.string()).optional(),
  content_group: contentGroupSchema.optional(),
  manager_user_id: z.string().optional(),
  status: z.enum(["ACTIVE", "HIDDEN", "ARCHIVED"]).optional(),
});

