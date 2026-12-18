import { google, type sheets_v4 } from "googleapis";
import { APP_DEFAULTS, IMMUTABLE_SHEETS } from "@/shared/constants/app-constants";
import { KeyedAsyncMutex } from "@/shared/infrastructure/async-mutex";
import { SHEET_HEADERS, SHEET_NAMES, type SheetName } from "./schema";
import type { ITableStore, RowObject } from "./store";

interface CacheEntry {
  rows: RowObject[];
  expiresAt: number;
}

const DEFAULT_CACHE_TTL_MS = 60_000;
const MAX_RETRIES = APP_DEFAULTS.SHEETS_MAX_RETRIES;
const BATCH_WINDOW_MS = 15;
const SHEET_META_TTL_MS = 30 * 60_000;

/** Reference & configuration tables rarely change — cache for 5 minutes (write-through keeps them instant on edits). */
const LONG_CACHE_SHEETS = new Set<SheetName>([
  "Roles",
  "Permissions",
  "RolePermissions",
  "SystemSettings",
  "ApprovalPolicies",
  "AI_Configs",
  "AI_Prompts",
  "Classes",
  "Subjects",
  "SchoolYears",
  "Terms",
  "Lessons",
  "Topics",
  "ExamTemplates",
]);

/** User/auth scope tables — cache for 2 minutes (write-through keeps admin changes instant). */
const MEDIUM_CACHE_SHEETS = new Set<SheetName>([
  "Users",
  "UserRoles",
  "UserScopes",
]);

/** Append-only tables with ULID IDs — skip redundant pre-insert full-sheet read. */
const APPEND_ONLY_SHEETS = new Set<SheetName>([
  "ActivityLogs",
  "QuestionApprovals",
  "ExamExports",
  "Notifications",
  "AI_Jobs",
  "AI_Results",
  "AI_Reviews",
  "AI_Usage_Logs",
  "AI_Audit_Logs",
  "AI_Feedback",
  "AI_Conversations",
  "ApprovalEscalations",
  "ApprovalNotifications",
  "ImportBatches",
]);

function getSheetTtlMs(sheet: SheetName, defaultTtlMs: number): number {
  if (LONG_CACHE_SHEETS.has(sheet)) return Math.max(defaultTtlMs, 300_000);
  if (MEDIUM_CACHE_SHEETS.has(sheet)) return Math.max(defaultTtlMs, 120_000);
  return defaultTtlMs;
}

function isQuotaOrTransientError(err: unknown): { retryable: boolean; is429: boolean } {
  const status =
    typeof err === "object" && err !== null && "code" in err
      ? Number((err as { code?: unknown }).code)
      : 0;
  const msg = err instanceof Error ? err.message : "";
  const is429 = status === 429 || msg.includes("Quota exceeded");
  const retryable = is429 || status === 500 || status === 503;
  return { retryable, is429 };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const { retryable, is429 } = isQuotaOrTransientError(err);
      if (!retryable || attempt === MAX_RETRIES) {
        throw err;
      }
      const baseMs = is429 ? 1_200 : 400;
      const backoffMs =
        baseMs * Math.pow(2, attempt) + Math.floor(Math.random() * 250);
      await sleep(backoffMs);
    }
  }
  throw lastError;
}

function rowArrayToObject(headers: readonly string[], values: string[]): RowObject {
  const obj: RowObject = {};
  for (let i = 0; i < headers.length; i++) {
    obj[headers[i]] = values[i] ?? "";
  }
  return obj;
}

function objectToRowArray(headers: readonly string[], row: RowObject): string[] {
  return headers.map((h) => (row[h] !== undefined && row[h] !== null ? String(row[h]) : ""));
}

export class GoogleSheetsStore implements ITableStore {
  readonly provider = "sheets" as const;
  private readonly spreadsheetId: string;
  private readonly sheetsApi: sheets_v4.Sheets;
  private readonly cache = new Map<SheetName, CacheEntry>();
  private readonly inFlight = new Map<SheetName, Promise<RowObject[]>>();
  private readonly pendingBatch = new Map<
    SheetName,
    Array<{ resolve: (rows: RowObject[]) => void; reject: (err: unknown) => void }>
  >();
  private batchTimer: ReturnType<typeof setTimeout> | null = null;
  private sheetIdCache: { map: Map<string, number>; expiresAt: number } | null = null;
  private readonly writeMutex = new KeyedAsyncMutex();
  private readonly cacheTtlMs: number;

  constructor(options?: {
    spreadsheetId?: string;
    serviceAccountEmail?: string;
    privateKey?: string;
    cacheTtlMs?: number;
  }) {
    const spreadsheetId =
      options?.spreadsheetId ?? process.env.GOOGLE_SHEETS_SPREADSHEET_ID;
    const clientEmail =
      options?.serviceAccountEmail ?? process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
    const rawKey =
      options?.privateKey ?? process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;

    if (!spreadsheetId || !clientEmail || !rawKey) {
      throw new Error(
        "Missing Google Sheets credentials. Set GOOGLE_SHEETS_SPREADSHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, and GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY."
      );
    }

    this.spreadsheetId = spreadsheetId;
    this.cacheTtlMs = options?.cacheTtlMs ?? DEFAULT_CACHE_TTL_MS;

    const auth = new google.auth.JWT({
      email: clientEmail,
      key: rawKey.replace(/\\n/g, "\n"),
      scopes: ["https://www.googleapis.com/auth/spreadsheets"],
    });

    this.sheetsApi = google.sheets({ version: "v4", auth });
  }

  private setCache(sheet: SheetName, rows: RowObject[]): void {
    const ttl = getSheetTtlMs(sheet, this.cacheTtlMs);
    this.cache.set(sheet, { rows, expiresAt: Date.now() + ttl });
  }

  invalidateCache(sheets?: SheetName[]): void {
    if (!sheets) {
      this.cache.clear();
      return;
    }
    for (const s of sheets) {
      this.cache.delete(s);
    }
  }

  /**
   * Coalesces concurrent sheet reads within BATCH_WINDOW_MS into a SINGLE
   * Google Sheets `values.batchGet` API call (counts as 1 read request instead of N).
   */
  private enqueueBatchRead(sheet: SheetName): Promise<RowObject[]> {
    const existingFlight = this.inFlight.get(sheet);
    if (existingFlight) return existingFlight;

    const promise = new Promise<RowObject[]>((resolve, reject) => {
      const list = this.pendingBatch.get(sheet) ?? [];
      list.push({ resolve, reject });
      this.pendingBatch.set(sheet, list);

      if (!this.batchTimer) {
        this.batchTimer = setTimeout(() => {
          this.batchTimer = null;
          void this.flushBatchReads();
        }, BATCH_WINDOW_MS);
      }
    });

    this.inFlight.set(sheet, promise);
    return promise;
  }

  private isMissingRangeError(err: unknown): boolean {
    const status =
      typeof err === "object" && err !== null && "code" in err
        ? Number((err as { code?: unknown }).code)
        : 0;
    const msg = err instanceof Error ? err.message : "";
    return (
      status === 400 &&
      (msg.includes("Unable to parse range") || msg.includes("not found"))
    );
  }

  /**
   * Auto-creates ONLY the specific tabs that are missing in the Google Spreadsheet
   * and writes their row-1 headers, leaving all existing tabs & data 100% untouched.
   */
  private async ensureSpecificSheets(targetSheets: SheetName[]): Promise<void> {
    const meta = await withRetry(() =>
      this.sheetsApi.spreadsheets.get({
        spreadsheetId: this.spreadsheetId,
        fields: "sheets(properties(title))",
      })
    );
    const existingTitles = new Set(
      (meta.data.sheets ?? []).map((s) => s.properties?.title).filter(Boolean)
    );
    const missing = targetSheets.filter((name) => !existingTitles.has(name));
    if (missing.length === 0) return;

    await withRetry(() =>
      this.sheetsApi.spreadsheets.batchUpdate({
        spreadsheetId: this.spreadsheetId,
        requestBody: {
          requests: missing.map((title) => ({
            addSheet: { properties: { title } },
          })),
        },
      })
    );

    await withRetry(() =>
      this.sheetsApi.spreadsheets.values.batchUpdate({
        spreadsheetId: this.spreadsheetId,
        requestBody: {
          valueInputOption: "RAW",
          data: missing.map((sheet) => ({
            range: `'${sheet}'!A1`,
            values: [[...SHEET_HEADERS[sheet]]],
          })),
        },
      })
    );
    this.sheetIdCache = null;
  }

  private async flushBatchReads(): Promise<void> {
    const entries = Array.from(this.pendingBatch.entries());
    this.pendingBatch.clear();
    if (entries.length === 0) return;

    const sheets = entries.map(([sheet]) => sheet);
    const ranges = sheets.map((s) => `'${s}'!A2:ZZ`);

    const executeBatchGet = () =>
      withRetry(() =>
        this.sheetsApi.spreadsheets.values.batchGet({
          spreadsheetId: this.spreadsheetId,
          ranges,
        })
      );

    try {
      let response;
      try {
        response = await executeBatchGet();
      } catch (firstErr) {
        if (this.isMissingRangeError(firstErr)) {
          await this.ensureSpecificSheets(sheets);
          response = await executeBatchGet();
        } else {
          throw firstErr;
        }
      }

      const valueRanges = response.data.valueRanges ?? [];
      entries.forEach(([sheet, waiters], idx) => {
        const headers = SHEET_HEADERS[sheet];
        const rawRows = (valueRanges[idx]?.values as string[][] | undefined) ?? [];
        const rows = rawRows
          .filter((r) => r.length > 0 && Boolean(r[0]))
          .map((r) => rowArrayToObject(headers, r));
        this.setCache(sheet, rows);
        this.inFlight.delete(sheet);
        for (const w of waiters) w.resolve(rows);
      });
    } catch (err) {
      const { is429 } = isQuotaOrTransientError(err);
      for (const [sheet, waiters] of entries) {
        this.inFlight.delete(sheet);
        // Graceful stale-on-429 fallback so pages don't crash if we have cached rows
        const stale = this.cache.get(sheet);
        if (is429 && stale) {
          for (const w of waiters) w.resolve(stale.rows);
        } else {
          for (const w of waiters) w.reject(err);
        }
      }
    }
  }

  async getAll(sheet: SheetName): Promise<RowObject[]> {
    const cached = this.cache.get(sheet);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.rows;
    }
    return this.enqueueBatchRead(sheet);
  }

  async getMany(sheets: SheetName[]): Promise<Record<SheetName, RowObject[]>> {
    const uniqueSheets = Array.from(new Set(sheets));
    const result = {} as Record<SheetName, RowObject[]>;
    const missing: SheetName[] = [];

    for (const sheet of uniqueSheets) {
      const cached = this.cache.get(sheet);
      if (cached && cached.expiresAt > Date.now()) {
        result[sheet] = cached.rows;
      } else {
        missing.push(sheet);
      }
    }

    if (missing.length > 0) {
      const fetched = await Promise.all(
        missing.map((s) => this.enqueueBatchRead(s))
      );
      missing.forEach((sheet, idx) => {
        result[sheet] = fetched[idx];
      });
    }

    return result;
  }

  async findById(sheet: SheetName, id: string): Promise<RowObject | null> {
    const rows = await this.getAll(sheet);
    return rows.find((r) => r.id === id) ?? null;
  }

  async insert(sheet: SheetName, row: RowObject): Promise<RowObject> {
    if (!APPEND_ONLY_SHEETS.has(sheet)) {
      const existing = await this.findById(sheet, row.id);
      if (existing) {
        throw new Error(`Duplicate ID '${row.id}' in sheet '${sheet}'.`);
      }
    }

    const headers = SHEET_HEADERS[sheet];
    const values = [objectToRowArray(headers, row)];

    const doAppend = () =>
      withRetry(() =>
        this.sheetsApi.spreadsheets.values.append({
          spreadsheetId: this.spreadsheetId,
          range: `'${sheet}'!A:A`,
          // RAW prevents Google Sheets Formula Injection (=, +, -, @)
          valueInputOption: "RAW",
          insertDataOption: "INSERT_ROWS",
          requestBody: { values },
        })
      );

    try {
      await doAppend();
    } catch (err) {
      if (this.isMissingRangeError(err)) {
        await this.ensureSpecificSheets([sheet]);
        await doAppend();
      } else {
        throw err;
      }
    }

    // Write-through cache update (avoids unnecessary re-read on next access)
    const cached = this.cache.get(sheet);
    if (cached) {
      this.setCache(sheet, [...cached.rows, row]);
    }
    return row;
  }

  async insertMany(sheet: SheetName, rows: RowObject[]): Promise<RowObject[]> {
    if (rows.length === 0) return [];
    const headers = SHEET_HEADERS[sheet];
    const values = rows.map((row) => objectToRowArray(headers, row));

    await withRetry(() =>
      this.sheetsApi.spreadsheets.values.append({
        spreadsheetId: this.spreadsheetId,
        range: `'${sheet}'!A:A`,
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        requestBody: { values },
      })
    );

    const cached = this.cache.get(sheet);
    if (cached) {
      this.setCache(sheet, [...cached.rows, ...rows]);
    }
    return rows;
  }

  async updateById(
    sheet: SheetName,
    id: string,
    patch: Partial<RowObject>
  ): Promise<RowObject | null> {
    return this.writeMutex.runExclusive(sheet, async () => {
      let rows = await this.getAll(sheet);
      let rowIndex = rows.findIndex((r) => r.id === id);
      if (rowIndex === -1) {
        // Fallback: force a fresh read once in case another instance inserted it
        this.invalidateCache([sheet]);
        rows = await this.getAll(sheet);
        rowIndex = rows.findIndex((r) => r.id === id);
        if (rowIndex === -1) return null;
      }

      const updated: RowObject = { ...rows[rowIndex], ...patch, id };
      const headers = SHEET_HEADERS[sheet];
      const sheetRowNumber = rowIndex + 2; // Row 1 is header

      await withRetry(() =>
        this.sheetsApi.spreadsheets.values.update({
          spreadsheetId: this.spreadsheetId,
          range: `'${sheet}'!A${sheetRowNumber}`,
          valueInputOption: "RAW",
          requestBody: {
            values: [objectToRowArray(headers, updated)],
          },
        })
      );

      // Write-through cache update in place
      const nextRows = [...rows];
      nextRows[rowIndex] = updated;
      this.setCache(sheet, nextRows);
      return updated;
    });
  }

  async updateManyByIds(
    sheet: SheetName,
    ids: string[],
    patch: Partial<RowObject>
  ): Promise<number> {
    if (ids.length === 0) return 0;
    const idSet = new Set(ids);
    return this.writeMutex.runExclusive(sheet, async () => {
      const rows = await this.getAll(sheet);
      const headers = SHEET_HEADERS[sheet];
      const nextRows = [...rows];
      const data: Array<{ range: string; values: string[][] }> = [];

      for (let i = 0; i < rows.length; i++) {
        if (!idSet.has(rows[i].id)) continue;
        const updated: RowObject = { ...rows[i], ...patch, id: rows[i].id };
        nextRows[i] = updated;
        data.push({
          range: `'${sheet}'!A${i + 2}`,
          values: [objectToRowArray(headers, updated)],
        });
      }

      if (data.length === 0) return 0;

      // 1 single batch write request for ALL matched rows!
      await withRetry(() =>
        this.sheetsApi.spreadsheets.values.batchUpdate({
          spreadsheetId: this.spreadsheetId,
          requestBody: {
            valueInputOption: "RAW",
            data,
          },
        })
      );

      this.setCache(sheet, nextRows);
      return data.length;
    });
  }

  private async getSheetNumericId(sheet: SheetName): Promise<number | null> {
    if (this.sheetIdCache && this.sheetIdCache.expiresAt > Date.now()) {
      return this.sheetIdCache.map.get(sheet) ?? null;
    }
    const meta = await withRetry(() =>
      this.sheetsApi.spreadsheets.get({
        spreadsheetId: this.spreadsheetId,
        fields: "sheets(properties(sheetId,title))",
      })
    );
    const map = new Map<string, number>();
    for (const s of meta.data.sheets ?? []) {
      const title = s.properties?.title;
      const id = s.properties?.sheetId;
      if (title && id !== undefined && id !== null) {
        map.set(title, id);
      }
    }
    this.sheetIdCache = { map, expiresAt: Date.now() + SHEET_META_TTL_MS };
    return map.get(sheet) ?? null;
  }

  async deleteById(sheet: SheetName, id: string): Promise<boolean> {
    if (IMMUTABLE_SHEETS.has(sheet)) {
      throw new Error(`Immutable audit sheet '${sheet}' cannot be deleted.`);
    }

    return this.writeMutex.runExclusive(sheet, async () => {
      let rows = await this.getAll(sheet);
      let rowIndex = rows.findIndex((r) => r.id === id);
      if (rowIndex === -1) {
        this.invalidateCache([sheet]);
        rows = await this.getAll(sheet);
        rowIndex = rows.findIndex((r) => r.id === id);
        if (rowIndex === -1) return false;
      }

      const sheetId = await this.getSheetNumericId(sheet);
      if (sheetId === null) return false;

      const zeroBasedRow = rowIndex + 1; // Row 0 is header
      await withRetry(() =>
        this.sheetsApi.spreadsheets.batchUpdate({
          spreadsheetId: this.spreadsheetId,
          requestBody: {
            requests: [
              {
                deleteDimension: {
                  range: {
                    sheetId,
                    dimension: "ROWS",
                    startIndex: zeroBasedRow,
                    endIndex: zeroBasedRow + 1,
                  },
                },
              },
            ],
          },
        })
      );

      // Write-through cache splice
      const nextRows = rows.filter((_, idx) => idx !== rowIndex);
      this.setCache(sheet, nextRows);
      return true;
    });
  }

  async deleteManyByIds(sheet: SheetName, ids: string[]): Promise<number> {
    if (ids.length === 0) return 0;
    if (IMMUTABLE_SHEETS.has(sheet)) {
      throw new Error(`Immutable audit sheet '${sheet}' cannot be deleted.`);
    }

    const idSet = new Set(ids);
    return this.writeMutex.runExclusive(sheet, async () => {
      const rows = await this.getAll(sheet);
      const matchedIndices: number[] = [];
      for (let i = 0; i < rows.length; i++) {
        if (idSet.has(rows[i].id)) matchedIndices.push(i);
      }
      if (matchedIndices.length === 0) return 0;

      const sheetId = await this.getSheetNumericId(sheet);
      if (sheetId === null) return 0;

      // Sort descending and merge contiguous ranges so bottom deletions never shift earlier rows
      matchedIndices.sort((a, b) => b - a);
      const ranges: Array<{ startIndex: number; endIndex: number }> = [];
      for (const idx of matchedIndices) {
        const zeroBased = idx + 1; // Row 0 is header
        const last = ranges[ranges.length - 1];
        if (last && last.startIndex === zeroBased + 1) {
          last.startIndex = zeroBased;
        } else {
          ranges.push({ startIndex: zeroBased, endIndex: zeroBased + 1 });
        }
      }

      // 1 single batchUpdate write request for ALL matched rows in this sheet!
      await withRetry(() =>
        this.sheetsApi.spreadsheets.batchUpdate({
          spreadsheetId: this.spreadsheetId,
          requestBody: {
            requests: ranges.map((r) => ({
              deleteDimension: {
                range: {
                  sheetId,
                  dimension: "ROWS",
                  startIndex: r.startIndex,
                  endIndex: r.endIndex,
                },
              },
            })),
          },
        })
      );

      const nextRows = rows.filter((r) => !idSet.has(r.id));
      this.setCache(sheet, nextRows);
      return matchedIndices.length;
    });
  }

  /**
   * Ensures all 29 required tabs exist and have exact headers in row 1.
   */
  async ensureAllSheets(): Promise<{ created: SheetName[] }> {
    const meta = await withRetry(() =>
      this.sheetsApi.spreadsheets.get({
        spreadsheetId: this.spreadsheetId,
        fields: "sheets(properties(title))",
      })
    );
    const existingTitles = new Set(
      (meta.data.sheets ?? []).map((s) => s.properties?.title).filter(Boolean)
    );

    const missing = SHEET_NAMES.filter((name) => !existingTitles.has(name));
    if (missing.length > 0) {
      await withRetry(() =>
        this.sheetsApi.spreadsheets.batchUpdate({
          spreadsheetId: this.spreadsheetId,
          requestBody: {
            requests: missing.map((title) => ({
              addSheet: { properties: { title } },
            })),
          },
        })
      );
    }

    // Write headers to row 1 of every sheet
    await withRetry(() =>
      this.sheetsApi.spreadsheets.values.batchUpdate({
        spreadsheetId: this.spreadsheetId,
        requestBody: {
          valueInputOption: "RAW",
          data: SHEET_NAMES.map((sheet) => ({
            range: `'${sheet}'!A1`,
            values: [[...SHEET_HEADERS[sheet]]],
          })),
        },
      })
    );

    this.invalidateCache();
    return { created: missing };
  }
}

