"use client";

import React, { useMemo, useState } from "react";
import {
  getHiepThongLevel,
  HIEP_THONG_LEVELS,
} from "@/lib/constants/hiep-thong-curriculum";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { BookMarked, Lock } from "lucide-react";

/**
 * Read-only reference view for the fixed Giáo Lý Hiệp Thông 1 - 12 curriculum (TGP Sài Gòn).
 * Assigning a curriculum level to a Class is done directly in Ngành & Lớp học (/classes).
 */
export function HiepThongPresetPanel() {
  const [selectedLevel, setSelectedLevel] = useState<number>(1);

  const levelSpec = useMemo(
    () => getHiepThongLevel(selectedLevel) ?? HIEP_THONG_LEVELS[0],
    [selectedLevel]
  );

  return (
    <Card className="border-blue-200 bg-blue-50/30">
      <CardHeader className="pb-3">
        <div className="flex items-start gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700">
            <BookMarked className="h-5 w-5" />
          </div>
          <div>
            <CardTitle className="flex flex-wrap items-center gap-2 text-base">
              Chương trình Chuẩn Cố định: Giáo Lý Hiệp Thông 1 - 12
              <Badge variant="navy" className="gap-1">
                <Lock className="h-3 w-3" /> Chỉ xem • Chuẩn TGP Sài Gòn
              </Badge>
            </CardTitle>
            <CardDescription className="text-xs">
              Danh mục Bài học &amp; Chủ đề cố định chính xác theo sách Giáo Lý
              Hiệp Thông (HT 1 đến HT 12). Việc chọn chương trình cho từng Lớp
              được thực hiện khi tạo Lớp trong mục Ngành &amp; Lớp học.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {HIEP_THONG_LEVELS.map((lv) => (
            <button
              key={lv.level}
              type="button"
              onClick={() => setSelectedLevel(lv.level)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                selectedLevel === lv.level
                  ? "bg-blue-700 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Hiệp Thông {lv.level} ({lv.lessons.length})
            </button>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5 text-xs">
            <span className="font-semibold text-slate-800">
              {levelSpec.name} - {levelSpec.lessons.length} Gặp gỡ (Bài học &amp; Chủ đề cố định)
            </span>
            <span className="text-slate-500">
              Gợi ý lớp: {levelSpec.suggestedClassNames.join(" / ")}
            </span>
          </div>
          <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
            {levelSpec.lessons.map((item) => (
              <div
                key={item.code}
                className="flex items-center justify-between gap-3 px-4 py-2 text-xs"
              >
                <span className="font-medium text-slate-800">{item.title}</span>
                <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600">
                  Chủ đề cố định
                </span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
