"use client";

import React from "react";
import type { ClassRecord, SubjectRecord } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { GuidePanel } from "@/components/shared/guide-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { BookOpen, Lock, ShieldCheck } from "lucide-react";

interface SubjectsManagerProps {
  initialSubjects: SubjectRecord[];
  classes: ClassRecord[];
  canCreate: boolean;
  canEdit: boolean;
}

export function SubjectsManager({ initialSubjects }: SubjectsManagerProps) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Danh mục Môn học Hệ thống
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Hệ thống áp dụng thống nhất đúng 2 môn học cố định (Giáo lý và Kinh
          Thánh) dùng chung cho tất cả các Ngành và Lớp.
        </p>
      </div>

      <GuidePanel {...PAGE_GUIDES.subjects} />

      <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-sm text-blue-900">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
        <div>
          <div className="font-semibold">
            Danh mục môn học mặc định (chỉ xem)
          </div>
          <p className="mt-0.5 text-xs text-blue-800">
            Hai môn học <strong>Giáo lý</strong> và <strong>Kinh Thánh</strong>{" "}
            được chuẩn hóa cố định để đảm bảo tính đồng bộ giữa Chương trình
            học, Chủ đề, Ngân hàng câu hỏi, Import Excel và Tạo đề thi. Người
            dùng không thêm, sửa hoặc xóa môn học.
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {initialSubjects.map((sub) => (
          <Card key={sub.id} className="border-slate-200">
            <CardHeader className="pb-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">{sub.name}</CardTitle>
                    <CardDescription className="text-xs">
                      Áp dụng chung cho tất cả các Ngành và Lớp
                    </CardDescription>
                  </div>
                </div>
                <Badge variant="success">Đang hoạt động</Badge>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-slate-600">
              <p>{sub.description}</p>
              <div className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-3 py-2 text-slate-700">
                <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  Quy trình phê duyệt 2 cấp (Huynh trưởng cấp cao → Cha) áp dụng
                  cho nội dung {sub.name}.
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
