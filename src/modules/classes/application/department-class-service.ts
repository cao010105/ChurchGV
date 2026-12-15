import { classesRepo } from "@/lib/db/repositories";
import { canAccessScope } from "@/lib/rbac/authorization";
import { BusinessRuleError, NotFoundError } from "@/shared/domain/errors";
import type { ActorContext, ClassRecord } from "@/types/domain";

export interface DepartmentDTO {
  id: string;
  code: string;
  name: string;
  description: string;
  status: ClassRecord["status"];
  sort_order: number;
}

export interface ClassItemDTO {
  id: string;
  departmentId: string;
  code: string;
  name: string;
  description: string;
  status: ClassRecord["status"];
  sort_order: number;
}

export interface DepartmentClassIntegrityReport {
  totalRecords: number;
  departmentCount: number;
  classCount: number;
  orphanClasses: ClassRecord[];
  invalidParentClasses: ClassRecord[];
  duplicateCodes: string[];
  healthy: boolean;
}

export function toDepartmentDTO(record: ClassRecord): DepartmentDTO {
  return {
    id: record.id,
    code: record.code,
    name: record.name,
    description: record.description,
    status: record.status,
    sort_order: record.sort_order,
  };
}

export function toClassItemDTO(record: ClassRecord): ClassItemDTO {
  return {
    id: record.id,
    departmentId: record.parent_id,
    code: record.code,
    name: record.name,
    description: record.description,
    status: record.status,
    sort_order: record.sort_order,
  };
}

/**
 * Domain & Application Service enforcing the strict hierarchy:
 * Department (node_type="SECTOR") -> Class (node_type="CLASS", parent_id=department.id).
 */
export class DepartmentClassService {
  async listActiveDepartments(actor: ActorContext): Promise<DepartmentDTO[]> {
    const all = await classesRepo.list();
    const activeSectors = all.filter(
      (c) => c.node_type === "SECTOR" && c.status === "ACTIVE"
    );

    if (
      actor.roles.includes("SUPER_ADMIN") ||
      actor.scopes.some((s) => s.scope_type === "ALL")
    ) {
      return activeSectors.map(toDepartmentDTO);
    }

    // Include a sector if actor has scope on the sector itself OR on any child class under it
    return activeSectors
      .filter((sector) => {
        if (canAccessScope(actor, { classId: sector.id })) return true;
        return all.some(
          (child) =>
            child.node_type === "CLASS" &&
            child.status === "ACTIVE" &&
            child.parent_id === sector.id &&
            canAccessScope(actor, { classId: child.id })
        );
      })
      .map(toDepartmentDTO);
  }

  async listActiveClassesByDepartment(
    actor: ActorContext,
    departmentId: string
  ): Promise<ClassItemDTO[]> {
    if (!departmentId.trim()) return [];
    const all = await classesRepo.list();

    const dept = all.find(
      (c) =>
        c.id === departmentId &&
        c.node_type === "SECTOR" &&
        c.status === "ACTIVE"
    );
    if (!dept) {
      throw new NotFoundError(
        "Ngành được chọn không tồn tại hoặc đã ngừng hoạt động.",
        "DEPARTMENT_NOT_FOUND"
      );
    }

    const childClasses = all.filter(
      (c) =>
        c.node_type === "CLASS" &&
        c.status === "ACTIVE" &&
        c.parent_id === departmentId
    );

    if (
      actor.roles.includes("SUPER_ADMIN") ||
      actor.scopes.some((s) => s.scope_type === "ALL") ||
      canAccessScope(actor, { classId: dept.id })
    ) {
      return childClasses.map(toClassItemDTO);
    }

    return childClasses
      .filter((cls) => canAccessScope(actor, { classId: cls.id }))
      .map(toClassItemDTO);
  }

  /**
   * Backend authority check for every mutation involving Department & Class.
   * Rejects any request where classId does not belong to departmentId with
   * error code CLASS_DOES_NOT_BELONG_TO_DEPARTMENT.
   */
  async assertValidDepartmentClass(
    actor: ActorContext,
    params: { departmentId?: string; classId: string }
  ): Promise<{ department: ClassRecord | null; classRecord: ClassRecord }> {
    const all = await classesRepo.list();
    const classRecord = all.find((c) => c.id === params.classId);

    if (!classRecord) {
      throw new NotFoundError("Lớp học không tồn tại.", "CLASS_NOT_FOUND");
    }
    if (classRecord.status !== "ACTIVE") {
      throw new BusinessRuleError(
        "Lớp học đang bị ẩn hoặc đã lưu trữ, không thể sử dụng.",
        "CLASS_INACTIVE"
      );
    }

    // When departmentId is provided (standard hierarchical flow): enforce strict parent-child match!
    if (params.departmentId && params.departmentId.trim().length > 0) {
      const department = all.find(
        (c) => c.id === params.departmentId && c.node_type === "SECTOR"
      );
      if (!department) {
        throw new NotFoundError(
          "Ngành không tồn tại.",
          "DEPARTMENT_NOT_FOUND"
        );
      }
      if (department.status !== "ACTIVE") {
        throw new BusinessRuleError(
          "Ngành đang ngừng hoạt động.",
          "DEPARTMENT_INACTIVE"
        );
      }
      if (classRecord.node_type !== "CLASS") {
        throw new BusinessRuleError(
          "Vui lòng chọn một Lớp hợp lệ trực thuộc Ngành.",
          "CLASS_DOES_NOT_BELONG_TO_DEPARTMENT"
        );
      }
      if (classRecord.parent_id !== department.id) {
        throw new BusinessRuleError(
          `Lớp "${classRecord.name}" không thuộc "${department.name}".`,
          "CLASS_DOES_NOT_BELONG_TO_DEPARTMENT"
        );
      }

      // Scope check
      const hasFullAccess =
        actor.roles.includes("SUPER_ADMIN") ||
        actor.scopes.some((s) => s.scope_type === "ALL");
      if (
        !hasFullAccess &&
        !canAccessScope(actor, { classId: classRecord.id }) &&
        !canAccessScope(actor, { classId: department.id })
      ) {
        throw new BusinessRuleError(
          "Bạn không có quyền truy cập Ngành/Lớp này.",
          "OUT_OF_SCOPE"
        );
      }

      return { department, classRecord };
    }

    // Legacy compatibility when departmentId is omitted: if classRecord is a CLASS, verify its parent SECTOR exists & is ACTIVE
    if (classRecord.node_type === "CLASS") {
      const parentDept = all.find(
        (c) =>
          c.id === classRecord.parent_id &&
          c.node_type === "SECTOR" &&
          c.status === "ACTIVE"
      );
      if (!parentDept) {
        throw new BusinessRuleError(
          "Lớp học không có Ngành cha hợp lệ.",
          "CLASS_DOES_NOT_BELONG_TO_DEPARTMENT"
        );
      }
      return { department: parentDept, classRecord };
    }

    return { department: classRecord, classRecord };
  }

  /**
   * Read-only integrity audit detecting orphan classes, broken references, and duplicate codes.
   * Never deletes or mutates existing data automatically.
   */
  async auditIntegrity(): Promise<DepartmentClassIntegrityReport> {
    const all = await classesRepo.list();
    const departments = all.filter((c) => c.node_type === "SECTOR");
    const classes = all.filter((c) => c.node_type === "CLASS");
    const deptIds = new Set(departments.map((d) => d.id));

    const orphanClasses = classes.filter((c) => !c.parent_id);
    const invalidParentClasses = classes.filter(
      (c) => Boolean(c.parent_id) && !deptIds.has(c.parent_id)
    );

    const codeCounts = new Map<string, number>();
    for (const r of all) {
      const k = r.code.toUpperCase();
      codeCounts.set(k, (codeCounts.get(k) ?? 0) + 1);
    }
    const duplicateCodes = Array.from(codeCounts.entries())
      .filter(([, count]) => count > 1)
      .map(([code]) => code);

    return {
      totalRecords: all.length,
      departmentCount: departments.length,
      classCount: classes.length,
      orphanClasses,
      invalidParentClasses,
      duplicateCodes,
      healthy:
        orphanClasses.length === 0 &&
        invalidParentClasses.length === 0 &&
        duplicateCodes.length === 0,
    };
  }
}

export const departmentClassService = new DepartmentClassService();

