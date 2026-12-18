import fs from "fs";
import path from "path";
import { SHEET_NAMES, type SheetName } from "./schema";
import {
  SEED_AI_CONFIGS,
  SEED_AI_PROMPTS,
  SEED_APPROVAL_POLICIES,
  SEED_CLASSES,
  SEED_PERMISSIONS,
  SEED_ROLE_PERMISSIONS,
  SEED_ROLES,
  SEED_SETTINGS,
} from "./seed-data";
import { IMMUTABLE_SHEETS } from "@/shared/constants/app-constants";
import type { ITableStore, RowObject } from "./store";

function toRowObject(item: object): RowObject {
  const row: RowObject = {};
  for (const [k, v] of Object.entries(item)) {
    row[k] = v === undefined || v === null ? "" : String(v);
  }
  return row;
}

function createInitialTables(): Record<SheetName, RowObject[]> {
  const tables = {} as Record<SheetName, RowObject[]>;
  for (const name of SHEET_NAMES) {
    tables[name] = [];
  }
  tables.Roles = SEED_ROLES.map(toRowObject);
  tables.Permissions = SEED_PERMISSIONS.map(toRowObject);
  tables.RolePermissions = SEED_ROLE_PERMISSIONS.map(toRowObject);
  tables.Classes = SEED_CLASSES.map(toRowObject);
  tables.ApprovalPolicies = SEED_APPROVAL_POLICIES.map(toRowObject);
  tables.SystemSettings = SEED_SETTINGS.map(toRowObject);
  tables.AI_Configs = SEED_AI_CONFIGS.map(toRowObject);
  tables.AI_Prompts = SEED_AI_PROMPTS.map(toRowObject);
  return tables;
}

/**
 * In-memory (optionally JSON-persisted) TableStore for automated tests
 * and local development when Google Sheets credentials are not yet configured.
 */
export class MemoryTableStore implements ITableStore {
  readonly provider = "memory" as const;
  private tables: Record<SheetName, RowObject[]>;
  private readonly persistPath?: string;

  constructor(options?: { persistPath?: string; seed?: boolean }) {
    this.persistPath = options?.persistPath;
    if (this.persistPath && fs.existsSync(this.persistPath)) {
      const raw = fs.readFileSync(this.persistPath, "utf8");
      this.tables = JSON.parse(raw) as Record<SheetName, RowObject[]>;
      for (const name of SHEET_NAMES) {
        if (!this.tables[name]) this.tables[name] = [];
      }
    } else {
      this.tables =
        options?.seed === false
          ? (Object.fromEntries(SHEET_NAMES.map((n) => [n, []])) as unknown as Record<
              SheetName,
              RowObject[]
            >)
          : createInitialTables();
      this.persist();
    }
  }

  private persist(): void {
    if (!this.persistPath) return;
    const dir = path.dirname(this.persistPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(this.persistPath, JSON.stringify(this.tables, null, 2), "utf8");
  }

  invalidateCache(): void {
    // No-op for in-memory store
  }

  async getAll(sheet: SheetName): Promise<RowObject[]> {
    return this.tables[sheet].map((r) => ({ ...r }));
  }

  async getMany(sheets: SheetName[]): Promise<Record<SheetName, RowObject[]>> {
    const result = {} as Record<SheetName, RowObject[]>;
    for (const s of sheets) {
      result[s] = await this.getAll(s);
    }
    return result;
  }

  async findById(sheet: SheetName, id: string): Promise<RowObject | null> {
    const found = this.tables[sheet].find((r) => r.id === id);
    return found ? { ...found } : null;
  }

  async insert(sheet: SheetName, row: RowObject): Promise<RowObject> {
    if (this.tables[sheet].some((r) => r.id === row.id)) {
      throw new Error(`Duplicate ID '${row.id}' in sheet '${sheet}'.`);
    }
    const copy = { ...row };
    this.tables[sheet].push(copy);
    this.persist();
    return { ...copy };
  }

  async insertMany(sheet: SheetName, rows: RowObject[]): Promise<RowObject[]> {
    const inserted: RowObject[] = [];
    for (const row of rows) {
      inserted.push(await this.insert(sheet, row));
    }
    return inserted;
  }

  async updateById(
    sheet: SheetName,
    id: string,
    patch: Partial<RowObject>
  ): Promise<RowObject | null> {
    const idx = this.tables[sheet].findIndex((r) => r.id === id);
    if (idx === -1) return null;
    const updated: RowObject = { ...this.tables[sheet][idx], ...patch, id };
    this.tables[sheet][idx] = updated;
    this.persist();
    return { ...updated };
  }

  async updateManyByIds(
    sheet: SheetName,
    ids: string[],
    patch: Partial<RowObject>
  ): Promise<number> {
    const idSet = new Set(ids);
    let count = 0;
    for (let i = 0; i < this.tables[sheet].length; i++) {
      const row = this.tables[sheet][i];
      if (idSet.has(row.id)) {
        this.tables[sheet][i] = { ...row, ...patch, id: row.id };
        count++;
      }
    }
    if (count > 0) this.persist();
    return count;
  }

  async deleteById(sheet: SheetName, id: string): Promise<boolean> {
    if (IMMUTABLE_SHEETS.has(sheet)) {
      throw new Error(`Immutable audit sheet '${sheet}' cannot be deleted.`);
    }
    const idx = this.tables[sheet].findIndex((r) => r.id === id);
    if (idx === -1) return false;
    this.tables[sheet].splice(idx, 1);
    this.persist();
    return true;
  }

  async deleteManyByIds(sheet: SheetName, ids: string[]): Promise<number> {
    if (IMMUTABLE_SHEETS.has(sheet)) {
      throw new Error(`Immutable audit sheet '${sheet}' cannot be deleted.`);
    }
    const idSet = new Set(ids);
    const before = this.tables[sheet].length;
    this.tables[sheet] = this.tables[sheet].filter((r) => !idSet.has(r.id));
    const removed = before - this.tables[sheet].length;
    if (removed > 0) this.persist();
    return removed;
  }
}
