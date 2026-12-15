"use client";

import React from "react";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";

export function PrintTriggerBar({ examTitle }: { examTitle: string }) {
  return (
    <div className="mb-6 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-100 px-4 py-3 print:hidden">
      <span className="text-sm font-medium text-slate-700">
        Bố cục In A4 chuyên dụng — {examTitle}
      </span>
      <Button size="sm" onClick={() => window.print()}>
        <Printer className="h-4 w-4" />
        In ngay (Ctrl + P)
      </Button>
    </div>
  );
}

