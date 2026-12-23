import React from "react";
import Link from "next/link";
import { CardContent } from "./card";
import { AnimatedCounter, Tilt3DCard } from "./motion-primitives";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon: React.ReactNode;
  tone?: "primary" | "success" | "warning" | "danger" | "neutral";
  href?: string;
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
  href,
}: StatCardProps) {
  const content = (
    <Tilt3DCard
      maxTiltDeg={3.5}
      className={cn("group h-full", href && "cursor-pointer")}
    >
      <div className="pointer-events-none absolute -right-6 -top-6 h-20 w-20 rounded-full bg-[var(--color-primary)]/5 blur-xl transition-opacity duration-300 group-hover:bg-[var(--color-primary)]/15" />
      <CardContent className="relative flex items-start justify-between gap-3 pt-5">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[var(--color-text-secondary)]">
            {label}
          </p>
          <p className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-[var(--color-text-primary)]">
            {typeof value === "number" ? (
              <AnimatedCounter value={value} />
            ) : (
              value
            )}
          </p>
          {subtext && (
            <p className="mt-1 truncate text-xs text-[var(--color-text-secondary)]">
              {subtext}
            </p>
          )}
        </div>
        <div
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl shadow-xs ring-1 ring-inset ring-black/5 transition-all duration-300 group-hover:scale-110 group-hover:rotate-3 dark:ring-white/10",
            TONE_MAP[tone]
          )}
        >
          {icon}
        </div>
      </CardContent>
    </Tilt3DCard>
  );

  if (href) {
    return (
      <Link href={href} className="block h-full">
        {content}
      </Link>
    );
  }

  return content;
}
