import path from "path";
import { GoogleSheetsStore } from "./sheets-store";
import { MemoryTableStore } from "./memory-store";
import type { ITableStore } from "./store";

const globalForStore = globalThis as unknown as {
  __churchExamTableStore?: ITableStore | null;
};

export function getTableStore(): ITableStore {
  if (globalForStore.__churchExamTableStore) {
    return globalForStore.__churchExamTableStore;
  }

  const provider = (process.env.DB_PROVIDER ?? "sheets").toLowerCase();

  if (provider === "memory") {
    const persistPath =
      process.env.NODE_ENV === "test"
        ? undefined
        : path.join(process.cwd(), ".local-data", "db.json");
    const store = new MemoryTableStore({ persistPath });
    globalForStore.__churchExamTableStore = store;
    return store;
  }

  if (provider === "sheets") {
    const store = new GoogleSheetsStore();
    globalForStore.__churchExamTableStore = store;
    return store;
  }

  throw new Error(
    `Unsupported DB_PROVIDER '${provider}'. Supported values: "sheets", "memory".`
  );
}

/** Used in automated tests to inject a fresh isolated MemoryTableStore. */
export function setTableStoreForTests(store: ITableStore | null): void {
  globalForStore.__churchExamTableStore = store;
}

