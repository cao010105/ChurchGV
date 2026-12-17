import { resolveFixedSubject } from "@/lib/constants/subjects";
import { createId, nowIso, toBool, toNumber } from "@/lib/utils";
import type {
  ActivityLogRecord,
  ClassNodeType,
  ClassRecord,
  ContentGroup,
  PermissionRecord,
  RecordStatus,
  RoleCode,
  RolePermissionRecord,
  RoleRecord,
  ScopeType,
  SubjectRecord,
  SystemSettingRecord,
  UserRecord,
  UserRoleRecord,
  UserScopeRecord,
  UserStatus,
} from "@/types/domain";
import { getTableStore } from "./index";
import type { RowObject } from "./store";

function parseUser(r: RowObject): UserRecord {
  return {
    id: r.id,
    email: r.email.toLowerCase().trim(),
    full_name: r.full_name,
    avatar_url: r.avatar_url,
    phone: r.phone,
    status: (r.status || "ACTIVE") as UserStatus,
    last_login_at: r.last_login_at,
    created_at: r.created_at,
    updated_at: r.updated_at,
    created_by: r.created_by,
    updated_by: r.updated_by,
  };
}

function parseRole(r: RowObject): RoleRecord {
  return {
    id: r.id,
    code: r.code as RoleCode,
    name: r.name,
    description: r.description,
    is_system: toBool(r.is_system),
    status: (r.status || "ACTIVE") as RecordStatus,
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

function parsePermission(r: RowObject): PermissionRecord {
  return {
    id: r.id,
    code: r.code,
    module: r.module as PermissionRecord["module"],
    action: r.action as PermissionRecord["action"],
    description: r.description,
    created_at: r.created_at,
  };
}

function parseUserRole(r: RowObject): UserRoleRecord {
  return {
    id: r.id,
    user_id: r.user_id,
    role_id: r.role_id,
    assigned_by: r.assigned_by,
    created_at: r.created_at,
  };
}

function parseRolePermission(r: RowObject): RolePermissionRecord {
  return {
    id: r.id,
    role_id: r.role_id,
    permission_id: r.permission_id,
    created_at: r.created_at,
  };
}

function parseUserScope(r: RowObject): UserScopeRecord {
  return {
    id: r.id,
    user_id: r.user_id,
    scope_type: r.scope_type as ScopeType,
    scope_id: r.scope_id,
    can_approve: toBool(r.can_approve),
    created_at: r.created_at,
    updated_at: r.updated_at,
    created_by: r.created_by,
  };
}

function parseClass(r: RowObject): ClassRecord {
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    node_type: (r.node_type || "CLASS") as ClassNodeType,
    parent_id: r.parent_id || "",
    description: r.description,
    sort_order: toNumber(r.sort_order, 0),
    status: (r.status || "ACTIVE") as RecordStatus,
    created_at: r.created_at,
    updated_at: r.updated_at,
    created_by: r.created_by,
    updated_by: r.updated_by,
  };
}

function parseSubject(r: RowObject): SubjectRecord {
  return {
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description,
    class_ids_json: r.class_ids_json || "[]",
    content_group: (r.content_group || "GENERAL") as ContentGroup,
    manager_user_id: r.manager_user_id || "",
    status: (r.status || "ACTIVE") as RecordStatus,
    created_at: r.created_at,
    updated_at: r.updated_at,
    created_by: r.created_by,
    updated_by: r.updated_by,
  };
}

function parseActivityLog(r: RowObject): ActivityLogRecord {
  return {
    id: r.id,
    user_id: r.user_id,
    user_email: r.user_email,
    action: r.action,
    entity_type: r.entity_type,
    entity_id: r.entity_id,
    changes_json: r.changes_json,
    metadata_json: r.metadata_json,
    created_at: r.created_at,
  };
}

function parseSetting(r: RowObject): SystemSettingRecord {
  return {
    id: r.id,
    key: r.key,
    value_json: r.value_json,
    category: (r.category || "GENERAL") as SystemSettingRecord["category"],
    description: r.description,
    updated_at: r.updated_at,
    updated_by: r.updated_by,
  };
}

export const usersRepo = {
  async list(): Promise<UserRecord[]> {
    const rows = await getTableStore().getAll("Users");
    return rows.map(parseUser);
  },

  async findById(id: string): Promise<UserRecord | null> {
    const row = await getTableStore().findById("Users", id);
    return row ? parseUser(row) : null;
  },

  async findByEmail(email: string): Promise<UserRecord | null> {
    const normalized = email.toLowerCase().trim();
    const rows = await getTableStore().getAll("Users");
    const found = rows.find((r) => r.email.toLowerCase().trim() === normalized);
    return found ? parseUser(found) : null;
  },

  async create(input: {
    email: string;
    full_name: string;
    avatar_url?: string;
    phone?: string;
    status: UserStatus;
    created_by: string;
  }): Promise<UserRecord> {
    const normalized = input.email.toLowerCase().trim();
    const existing = await this.findByEmail(normalized);
    if (existing) {
      throw new Error(`Email '${normalized}' đã tồn tại trong hệ thống.`);
    }
    const ts = nowIso();
    const row: RowObject = {
      id: createId("usr"),
      email: normalized,
      full_name: input.full_name.trim(),
      avatar_url: input.avatar_url ?? "",
      phone: input.phone ?? "",
      status: input.status,
      last_login_at: "",
      created_at: ts,
      updated_at: ts,
      created_by: input.created_by,
      updated_by: input.created_by,
    };
    const saved = await getTableStore().insert("Users", row);
    return parseUser(saved);
  },

  async update(
    id: string,
    patch: Partial<
      Pick<
        UserRecord,
        "full_name" | "avatar_url" | "phone" | "status" | "last_login_at" | "updated_by"
      >
    >
  ): Promise<UserRecord | null> {
    const updated = await getTableStore().updateById("Users", id, {
      ...patch,
      updated_at: nowIso(),
    });
    return updated ? parseUser(updated) : null;
  },
};

export const rbacRepo = {
  async loadRbacSnapshot() {
    const data = await getTableStore().getMany([
      "Roles",
      "Permissions",
      "UserRoles",
      "RolePermissions",
      "UserScopes",
    ]);
    return {
      roles: data.Roles.map(parseRole),
      permissions: data.Permissions.map(parsePermission),
      userRoles: data.UserRoles.map(parseUserRole),
      rolePermissions: data.RolePermissions.map(parseRolePermission),
      userScopes: data.UserScopes.map(parseUserScope),
    };
  },

  async listRoles(): Promise<RoleRecord[]> {
    const rows = await getTableStore().getAll("Roles");
    return rows.map(parseRole);
  },

  async findRoleByCode(code: RoleCode): Promise<RoleRecord | null> {
    const roles = await this.listRoles();
    return roles.find((r) => r.code === code) ?? null;
  },

  async setUserRoles(
    userId: string,
    roleCodes: RoleCode[],
    assignedBy: string
  ): Promise<void> {
    const store = getTableStore();
    const [allRoles, existingUserRoles] = await Promise.all([
      this.listRoles(),
      store.getAll("UserRoles"),
    ]);

    const currentForUser = existingUserRoles.filter((ur) => ur.user_id === userId);
    for (const ur of currentForUser) {
      await store.deleteById("UserRoles", ur.id);
    }

    const ts = nowIso();
    const uniqueCodes = Array.from(new Set(roleCodes));
    const rowsToInsert: RowObject[] = [];
    for (const code of uniqueCodes) {
      const role = allRoles.find((r) => r.code === code);
      if (!role) throw new Error(`Vai trò '${code}' không tồn tại.`);
      rowsToInsert.push({
        id: createId("uro"),
        user_id: userId,
        role_id: role.id,
        assigned_by: assignedBy,
        created_at: ts,
      });
    }
    if (rowsToInsert.length > 0) {
      await store.insertMany("UserRoles", rowsToInsert);
    }
  },

  async setUserScopes(
    userId: string,
    scopes: Array<{ scope_type: ScopeType; scope_id: string; can_approve?: boolean }>,
    actorId: string
  ): Promise<void> {
    const store = getTableStore();
    const existing = await store.getAll("UserScopes");
    for (const sc of existing.filter((s) => s.user_id === userId)) {
      await store.deleteById("UserScopes", sc.id);
    }

    const ts = nowIso();
    const rowsToInsert: RowObject[] = scopes.map((s) => ({
      id: createId("usc"),
      user_id: userId,
      scope_type: s.scope_type,
      scope_id: s.scope_id,
      can_approve: String(Boolean(s.can_approve)),
      created_at: ts,
      updated_at: ts,
      created_by: actorId,
    }));

    if (rowsToInsert.length > 0) {
      await store.insertMany("UserScopes", rowsToInsert);
    }
  },
};

export const classesRepo = {
  async list(): Promise<ClassRecord[]> {
    const rows = await getTableStore().getAll("Classes");
    return rows.map(parseClass).sort((a, b) => a.sort_order - b.sort_order);
  },

  async findById(id: string): Promise<ClassRecord | null> {
    const row = await getTableStore().findById("Classes", id);
    return row ? parseClass(row) : null;
  },

  async create(input: {
    code: string;
    name: string;
    node_type: ClassNodeType;
    parent_id?: string;
    description?: string;
    sort_order?: number;
    status?: RecordStatus;
    created_by: string;
  }): Promise<ClassRecord> {
    const all = await this.list();
    const normalizedCode = input.code.trim().toUpperCase();
    if (all.some((c) => c.code.toUpperCase() === normalizedCode)) {
      throw new Error(`Mã ngành/lớp '${normalizedCode}' đã tồn tại.`);
    }
    if (input.node_type === "CLASS") {
      if (!input.parent_id) {
        throw new Error("Lớp học bắt buộc phải trực thuộc một Ngành.");
      }
      const parent = all.find(
        (c) => c.id === input.parent_id && c.node_type === "SECTOR"
      );
      if (!parent) {
        throw new Error("Ngành cha không hợp lệ.");
      }
    }

    const ts = nowIso();
    const row: RowObject = {
      id: createId("cls"),
      code: normalizedCode,
      name: input.name.trim(),
      node_type: input.node_type,
      parent_id: input.node_type === "SECTOR" ? "" : (input.parent_id ?? ""),
      description: input.description?.trim() ?? "",
      sort_order: String(input.sort_order ?? all.length + 1),
      status: input.status ?? "ACTIVE",
      created_at: ts,
      updated_at: ts,
      created_by: input.created_by,
      updated_by: input.created_by,
    };
    const saved = await getTableStore().insert("Classes", row);
    return parseClass(saved);
  },

  async update(
    id: string,
    patch: Partial<{
      name: string;
      parent_id: string;
      description: string;
      sort_order: number;
      status: RecordStatus;
      updated_by: string;
    }>
  ): Promise<ClassRecord | null> {
    const stringPatch: Partial<RowObject> = { updated_at: nowIso() };
    if (patch.name !== undefined) stringPatch.name = patch.name.trim();
    if (patch.parent_id !== undefined) stringPatch.parent_id = patch.parent_id;
    if (patch.description !== undefined)
      stringPatch.description = patch.description.trim();
    if (patch.sort_order !== undefined)
      stringPatch.sort_order = String(patch.sort_order);
    if (patch.status !== undefined) stringPatch.status = patch.status;
    if (patch.updated_by !== undefined) stringPatch.updated_by = patch.updated_by;

    const updated = await getTableStore().updateById("Classes", id, stringPatch);
    return updated ? parseClass(updated) : null;
  },
};

export const subjectsRepo = {
  async list(): Promise<SubjectRecord[]> {
    const rows = await getTableStore().getAll("Subjects");
    return rows.map(parseSubject);
  },

  async findById(id: string): Promise<SubjectRecord | null> {
    const row = await getTableStore().findById("Subjects", id);
    if (row) return parseSubject(row);
    return resolveFixedSubject(id);
  },

  async create(input: {
    code: string;
    name: string;
    description?: string;
    class_ids: string[];
    content_group: ContentGroup;
    manager_user_id?: string;
    status?: RecordStatus;
    created_by: string;
  }): Promise<SubjectRecord> {
    const all = await this.list();
    const normalizedCode = input.code.trim().toUpperCase();
    if (all.some((s) => s.code.toUpperCase() === normalizedCode)) {
      throw new Error(`Mã môn học '${normalizedCode}' đã tồn tại.`);
    }

    const ts = nowIso();
    const row: RowObject = {
      id: createId("sub"),
      code: normalizedCode,
      name: input.name.trim(),
      description: input.description?.trim() ?? "",
      class_ids_json: JSON.stringify(Array.from(new Set(input.class_ids))),
      content_group: input.content_group,
      manager_user_id: input.manager_user_id ?? "",
      status: input.status ?? "ACTIVE",
      created_at: ts,
      updated_at: ts,
      created_by: input.created_by,
      updated_by: input.created_by,
    };
    const saved = await getTableStore().insert("Subjects", row);
    return parseSubject(saved);
  },

  async update(
    id: string,
    patch: Partial<{
      name: string;
      description: string;
      class_ids: string[];
      content_group: ContentGroup;
      manager_user_id: string;
      status: RecordStatus;
      updated_by: string;
    }>
  ): Promise<SubjectRecord | null> {
    const stringPatch: Partial<RowObject> = { updated_at: nowIso() };
    if (patch.name !== undefined) stringPatch.name = patch.name.trim();
    if (patch.description !== undefined)
      stringPatch.description = patch.description.trim();
    if (patch.class_ids !== undefined)
      stringPatch.class_ids_json = JSON.stringify(
        Array.from(new Set(patch.class_ids))
      );
    if (patch.content_group !== undefined)
      stringPatch.content_group = patch.content_group;
    if (patch.manager_user_id !== undefined)
      stringPatch.manager_user_id = patch.manager_user_id;
    if (patch.status !== undefined) stringPatch.status = patch.status;
    if (patch.updated_by !== undefined) stringPatch.updated_by = patch.updated_by;

    const updated = await getTableStore().updateById("Subjects", id, stringPatch);
    return updated ? parseSubject(updated) : null;
  },
};

export const auditRepo = {
  async append(input: {
    user_id: string;
    user_email: string;
    action: string;
    entity_type: string;
    entity_id: string;
    changes?: unknown;
    metadata?: unknown;
  }): Promise<ActivityLogRecord> {
    const row: RowObject = {
      id: createId("log"),
      user_id: input.user_id,
      user_email: input.user_email,
      action: input.action,
      entity_type: input.entity_type,
      entity_id: input.entity_id,
      changes_json: JSON.stringify(input.changes ?? {}),
      metadata_json: JSON.stringify(input.metadata ?? {}),
      created_at: nowIso(),
    };
    const saved = await getTableStore().insert("ActivityLogs", row);
    return parseActivityLog(saved);
  },

  async listRecent(limit = 100): Promise<ActivityLogRecord[]> {
    const rows = await getTableStore().getAll("ActivityLogs");
    return rows
      .map(parseActivityLog)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, limit);
  },
};

export const settingsRepo = {
  async list(): Promise<SystemSettingRecord[]> {
    const rows = await getTableStore().getAll("SystemSettings");
    return rows.map(parseSetting);
  },

  async getByKey(key: string): Promise<SystemSettingRecord | null> {
    const all = await this.list();
    return all.find((s) => s.key === key) ?? null;
  },

  async upsert(
    key: string,
    value: unknown,
    updatedBy: string
  ): Promise<SystemSettingRecord> {
    const existing = await this.getByKey(key);
    const valueJson = JSON.stringify(value);
    if (existing) {
      const updated = await getTableStore().updateById("SystemSettings", existing.id, {
        value_json: valueJson,
        updated_at: nowIso(),
        updated_by: updatedBy,
      });
      return parseSetting(updated!);
    }
    const saved = await getTableStore().insert("SystemSettings", {
      id: createId("set"),
      key,
      value_json: valueJson,
      category: "GENERAL",
      description: "",
      updated_at: nowIso(),
      updated_by: updatedBy,
    });
    return parseSetting(saved);
  },
};

