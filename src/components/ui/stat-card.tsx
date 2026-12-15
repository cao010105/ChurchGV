import React from "react";
import { Card, CardContent } from "./card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon: React.ReactNode;
  tone?: "primary" | "success" | "warning" | "danger" | "neutral";
}

const TONE_MAP = {
  primary: "bg-[var(--color-primary-soft)] text-[var(--color-primary)]",
  success: "bg-[var(--color-success-soft)] text-[var(--color-success)]",
  warning: "bg-[var(--color-warning-soft)] text-[var(--color-warning)]",
  danger: "bg-[var(--color-danger-soft)] text-[var(--color-danger)]",
  neutral:
    "bg-[var(--color-surface-subtle)] text-[var(--color-text-secondary)]",
};

export function StatCard({
  label,
  value,
  subtext,
  icon,
  tone = "primary",
}: StatCardProps) {
  return (
    <Card className="hover:border-[var(--color-primary)]/30">
      <CardContent className="flex items-start justify-between gap-3 pt-5">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--color-text-secondary)]">
            {label}
          </p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight text-[var(--color-text-primary)]">
            {value}
          </p>
          {subtext && (
            <p className="mt-1 truncate text-xs text-[var(--color-text-secondary)]">
              {subtext}
            </p>
          )}
        </div>
        <div
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)]",
            TONE_MAP[tone]
          )}
        >
          {icon}
        </div>
      </CardContent>
    </Card>
  );
}

