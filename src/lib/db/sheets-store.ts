import { google, type sheets_v4 } from "googleapis";
import { APP_DEFAULTS, IMMUTABLE_SHEETS } from "@/shared/constants/app-constants";
import { KeyedAsyncMutex } from "@/shared/infrastructure/async-mutex";
import { SHEET_HEADERS, SHEET_NAMES, type SheetName } from "./schema";
import type { ITableStore, RowObject } from "./store";

interface CacheEntry {
  rows: RowObject[];
  expiresAt: number;
}

const DEFAULT_CACHE_TTL_MS = APP_DEFAULTS.SHEETS_CACHE_TTL_MS;
const MAX_RETRIES = APP_DEFAULTS.SHEETS_MAX_RETRIES;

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
      const status =
        typeof err === "object" && err !== null && "code" in err
          ? Number((err as { code?: unknown }).code)
          : 0;
      const retryable = status === 429 || status === 500 || status === 503;
      if (!retryable || attempt === MAX_RETRIES) {
        throw err;
      }
      const backoffMs = 400 * Math.pow(2, attempt) + Math.floor(Math.random() * 150);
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

  invalidateCache(sheets?: SheetName[]): void {
    if (!sheets) {
      this.cache.clear();
      return;
    }
    for (const s of sheets) {
      this.cache.delete(s);
    }
  }

  async getAll(sheet: SheetName): Promise<RowObject[]> {
    const cached = this.cache.get(sheet);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.rows;
    }

    const headers = SHEET_HEADERS[sheet];
    const response = await withRetry(() =>
      this.sheetsApi.spreadsheets.values.get({
        spreadsheetId: this.spreadsheetId,
        range: `'${sheet}'!A2:ZZ`,
      })
    );

    const rawRows = (response.data.values as string[][] | undefined) ?? [];
    const rows = rawRows
      .filter((r) => r.length > 0 && Boolean(r[0]))
      .map((r) => rowArrayToObject(headers, r));

    this.cache.set(sheet, { rows, expiresAt: Date.now() + this.cacheTtlMs });
    return rows;
  }

  async getMany(sheets: SheetName[]): Promise<Record<SheetName, RowObject[]>> {
    const result = {} as Record<SheetName, RowObject[]>;
    const missing: SheetName[] = [];

    for (const sheet of sheets) {
      const cached = this.cache.get(sheet);
      if (cached && cached.expiresAt > Date.now()) {
        result[sheet] = cached.rows;
      } else {
        missing.push(sheet);
      }
    }

    if (missing.length > 0) {
      const ranges = missing.map((s) => `'${s}'!A2:ZZ`);
      const response = await withRetry(() =>
        this.sheetsApi.spreadsheets.values.batchGet({
          spreadsheetId: this.spreadsheetId,
          ranges,
        })
      );

      const valueRanges = response.data.valueRanges ?? [];
      missing.forEach((sheet, idx) => {
        const headers = SHEET_HEADERS[sheet];
        const rawRows = (valueRanges[idx]?.values as string[][] | undefined) ?? [];
        const rows = rawRows
          .filter((r) => r.length > 0 && Boolean(r[0]))
          .map((r) => rowArrayToObject(headers, r));
        this.cache.set(sheet, { rows, expiresAt: Date.now() + this.cacheTtlMs });
        result[sheet] = rows;
      });
    }

    return result;
  }

  async findById(sheet: SheetName, id: string): Promise<RowObject | null> {
    const rows = await this.getAll(sheet);
    return rows.find((r) => r.id === id) ?? null;
  }

  async insert(sheet: SheetName, row: RowObject): Promise<RowObject> {
    const existing = await this.findById(sheet, row.id);
    if (existing) {
      throw new Error(`Duplicate ID '${row.id}' in sheet '${sheet}'.`);
    }

    const headers = SHEET_HEADERS[sheet];
    const values = [objectToRowArray(headers, row)];

    await withRetry(() =>
      this.sheetsApi.spreadsheets.values.append({
        spreadsheetId: this.spreadsheetId,
        range: `'${sheet}'!A:A`,
        // RAW prevents Google Sheets Formula Injection (=, +, -, @)
        valueInputOption: "RAW",
        insertDataOption: "INSERT_ROWS",
        requestBody: { values },
      })
    );

    this.invalidateCache([sheet]);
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

    this.invalidateCache([sheet]);
    return rows;
  }

  async updateById(
    sheet: SheetName,
    id: string,
    patch: Partial<RowObject>
  ): Promise<RowObject | null> {
    return this.writeMutex.runExclusive(sheet, async () => {
      this.invalidateCache([sheet]);
      const rows = await this.getAll(sheet);
      const rowIndex = rows.findIndex((r) => r.id === id);
      if (rowIndex === -1) return null;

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

      this.invalidateCache([sheet]);
      return updated;
    });
  }

  async deleteById(sheet: SheetName, id: string): Promise<boolean> {
    if (IMMUTABLE_SHEETS.has(sheet)) {
      throw new Error(`Immutable audit sheet '${sheet}' cannot be deleted.`);
    }

    return this.writeMutex.runExclusive(sheet, async () => {
      this.invalidateCache([sheet]);
      const rows = await this.getAll(sheet);
      const rowIndex = rows.findIndex((r) => r.id === id);
      if (rowIndex === -1) return false;

      const meta = await withRetry(() =>
        this.sheetsApi.spreadsheets.get({
          spreadsheetId: this.spreadsheetId,
          fields: "sheets(properties(sheetId,title))",
        })
      );
      const targetSheet = meta.data.sheets?.find(
        (s) => s.properties?.title === sheet
      );
      const sheetId = targetSheet?.properties?.sheetId;
      if (sheetId === undefined || sheetId === null) return false;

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

      this.invalidateCache([sheet]);
      return true;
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

