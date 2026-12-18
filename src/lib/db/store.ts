import type { SheetName } from "./schema";

export type RowObject = Record<string, string>;

/**
 * Abstract table store interface so Business Logic & Repositories
 * are completely decoupled from Google Sheets vs PostgreSQL/Supabase.
 */
export interface ITableStore {
  readonly provider: "sheets" | "memory" | "postgres";

  /** Read all rows of a sheet/table as key-value objects (header -> string value). */
  getAll(sheet: SheetName): Promise<RowObject[]>;

  /** Batch read multiple sheets in one round-trip where supported. */
  getMany(sheets: SheetName[]): Promise<Record<SheetName, RowObject[]>>;

  /** Find single row by primary key `id`. */
  findById(sheet: SheetName, id: string): Promise<RowObject | null>;

  /** Append a new row. Must enforce unique `id`. */
  insert(sheet: SheetName, row: RowObject): Promise<RowObject>;

  /** Append multiple rows efficiently. */
  insertMany(sheet: SheetName, rows: RowObject[]): Promise<RowObject[]>;

  /** Update an existing row matched by `id`. */
  updateById(
    sheet: SheetName,
    id: string,
    patch: Partial<RowObject>
  ): Promise<RowObject | null>;

  /** Update multiple rows in a single batch write where supported. */
  updateManyByIds(
    sheet: SheetName,
    ids: string[],
    patch: Partial<RowObject>
  ): Promise<number>;

  /**
   * Delete row by `id`. Only permitted for join tables (UserRoles, RolePermissions, UserScopes).
   * Core entities & AuditLogs must NEVER be hard-deleted.
   */
  deleteById(sheet: SheetName, id: string): Promise<boolean>;

  /** Delete multiple rows in a single batch write where supported. */
  deleteManyByIds(sheet: SheetName, ids: string[]): Promise<number>;

  /** Invalidate any internal cache for the given sheet(s). */
  invalidateCache(sheets?: SheetName[]): void;
}

