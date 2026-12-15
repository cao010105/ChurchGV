/**
 * CLI script to initialize all 29 tabs, headers, and seed data in Google Sheets.
 * Usage: npm run sheets:init
 */
import fs from "fs";
import path from "path";
import { GoogleSheetsStore } from "../src/lib/db/sheets-store";

// Load .env.local or .env using Node 20.12+/24 built-in loadEnvFile
for (const file of [".env.local", ".env"]) {
  const fullPath = path.join(process.cwd(), file);
  if (fs.existsSync(fullPath) && typeof process.loadEnvFile === "function") {
    process.loadEnvFile(fullPath);
  }
}
import {
  SEED_AI_CONFIGS,
  SEED_AI_PROMPTS,
  SEED_APPROVAL_POLICIES,
  SEED_CLASSES,
  SEED_PERMISSIONS,
  SEED_ROLE_PERMISSIONS,
  SEED_ROLES,
  SEED_SETTINGS,
} from "../src/lib/db/seed-data";
import type { SheetName } from "../src/lib/db/schema";
import type { RowObject } from "../src/lib/db/store";

function toRowObject(item: object): RowObject {
  const row: RowObject = {};
  for (const [k, v] of Object.entries(item)) {
    row[k] = v === undefined || v === null ? "" : String(v);
  }
  return row;
}

async function seedIfEmpty(
  store: GoogleSheetsStore,
  sheet: SheetName,
  items: object[]
) {
  const existing = await store.getAll(sheet);
  if (existing.length > 0) {
    console.log(`  [SKIP] ${sheet}: đã có ${existing.length} dòng.`);
    return;
  }
  await store.insertMany(sheet, items.map(toRowObject));
  console.log(`  [SEED] ${sheet}: đã thêm ${items.length} dòng mặc định.`);
}

async function main() {
  console.log("=== KHỞI TẠO 29 BẢNG GOOGLE SHEETS CHO CHURCH EXAM SYSTEM ===");
  const store = new GoogleSheetsStore();
  const { created } = await store.ensureAllSheets();
  console.log(
    created.length > 0
      ? `Đã tạo mới ${created.length} tabs: ${created.join(", ")}`
      : "Tất cả 29 tabs đã tồn tại; đã đồng bộ lại hàng tiêu đề."
  );

  await seedIfEmpty(store, "Roles", SEED_ROLES);
  await seedIfEmpty(store, "Permissions", SEED_PERMISSIONS);
  await seedIfEmpty(store, "RolePermissions", SEED_ROLE_PERMISSIONS);
  await seedIfEmpty(store, "Classes", SEED_CLASSES);
  await seedIfEmpty(store, "ApprovalPolicies", SEED_APPROVAL_POLICIES);
  await seedIfEmpty(store, "SystemSettings", SEED_SETTINGS);
  await seedIfEmpty(store, "AI_Configs", SEED_AI_CONFIGS);
  await seedIfEmpty(store, "AI_Prompts", SEED_AI_PROMPTS);

  // Append any newly added Permissions / RolePermissions without touching existing rows
  const existingPerms = await store.getAll("Permissions");
  const existingPermIds = new Set(existingPerms.map((p) => p.id));
  const missingPerms = SEED_PERMISSIONS.filter((p) => !existingPermIds.has(p.id));
  if (missingPerms.length > 0) {
    await store.insertMany("Permissions", missingPerms.map(toRowObject));
    console.log(`  [MIGRATE] Permissions: đã bổ sung ${missingPerms.length} quyền mới.`);
  }

  const existingRolePerms = await store.getAll("RolePermissions");
  const existingRpIds = new Set(existingRolePerms.map((rp) => rp.id));
  const missingRps = SEED_ROLE_PERMISSIONS.filter((rp) => !existingRpIds.has(rp.id));
  if (missingRps.length > 0) {
    await store.insertMany("RolePermissions", missingRps.map(toRowObject));
    console.log(`  [MIGRATE] RolePermissions: đã bổ sung ${missingRps.length} phân quyền mới.`);
  }

  console.log("=== HOÀN TẤT KHỞI TẠO GOOGLE SHEETS ===");
}

main().catch((err) => {
  console.error("Lỗi khởi tạo Google Sheets:", err);
  process.exit(1);
});
