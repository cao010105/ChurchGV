"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
} from "lucide-react";

export interface GuidePanelProps {
  title?: string;
  description: string;
  steps: string[];
  note?: string;
  result?: string;
  defaultCollapsed?: boolean;
  className?: string;
}

/**
 * Reusable static frontend usage-guide panel placed below page titles and above main content.
 * Zero DB, zero API, responsive across desktop/tablet/mobile, Light & Dark Mode compatible.
 */
export function GuidePanel({
  title = "Hướng dẫn sử dụng",
  description,
  steps,
  note,
  result,
  defaultCollapsed = false,
  className = "",
}: GuidePanelProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [expanded, setExpanded] = useState(false);

  const hasExtraSteps = steps.length > 3;
  const hasMoreDetails = hasExtraSteps || Boolean(result);
  const visibleSteps = expanded ? steps : steps.slice(0, 3);

  return (
    <section
      aria-label={title}
      className={`rounded-[var(--radius-lg)] border border-[var(--color-primary)]/20 bg-gradient-to-r from-[var(--color-primary-soft)]/70 via-[var(--color-primary-soft)]/40 to-indigo-500/5 px-4 py-3 text-sm text-[var(--color-text-primary)] shadow-2xs backdrop-blur-xs transition-all ${className}`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary)]/12 text-[var(--color-primary)]">
            <BookOpen className="h-4 w-4" />
          </span>
          <h2 className="text-xs font-bold uppercase tracking-wide text-[var(--color-primary)] sm:text-sm">
            {title}
          </h2>
        </div>

        <div className="flex items-center gap-1.5">
          {!collapsed && hasMoreDetails && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-[var(--color-primary)] hover:bg-[var(--color-primary)]/10 cursor-pointer"
            >
              {expanded ? "Thu bớt chi tiết" : "Xem thêm"}
            </button>
          )}
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-expanded={!collapsed}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--color-primary)]/20 bg-[var(--color-surface)] px-2.5 py-1 text-xs font-medium text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] cursor-pointer"
          >
            {collapsed ? (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Mở hướng dẫn
              </>
            ) : (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Thu gọn
              </>
            )}
          </button>
        </div>
      </div>

      {/* Body */}
      {!collapsed && (
        <div className="mt-2.5 space-y-2.5 text-xs leading-relaxed sm:text-[13px]">
          <p className="text-[var(--color-text-primary)]">{description}</p>

          {visibleSteps.length > 0 && (
            <div>
              <div className="mb-1 font-semibold text-[var(--color-text-primary)]">
                Các bước thực hiện:
              </div>
              <ol className="list-decimal space-y-1 pl-5 text-[var(--color-text-secondary)]">
                {visibleSteps.map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>
          )}

          {expanded && result && (
            <div className="flex items-start gap-2 rounded-lg bg-[var(--color-success-soft)] px-3 py-2 text-[var(--color-success)]">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <strong>Kết quả:</strong> {result}
              </div>
            </div>
          )}

          {note && (
            <div className="flex items-start gap-2 rounded-lg border border-[var(--color-warning)]/25 bg-[var(--color-warning-soft)] px-3 py-2 text-[var(--color-warning)]">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <strong>Lưu ý:</strong> {note}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

/**
 * Compact accessible (?) tooltip for explaining important form inputs without cluttering UI.
 * Works on both desktop hover/focus and mobile tap.
 */
export function FieldTooltip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative ml-1 inline-flex items-center align-middle">
      <button
        type="button"
        aria-label={text}
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        className="inline-flex h-4 w-4 items-center justify-center rounded-full text-[var(--color-text-secondary)] hover:text-[var(--color-primary)] cursor-pointer"
      >
        <HelpCircle className="h-3.5 w-3.5" />
      </button>
      {open && (
        <span
          role="tooltip"
          className="absolute bottom-full left-1/2 z-50 mb-1.5 w-56 -translate-x-1/2 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1.5 text-[11px] font-normal leading-snug text-[var(--color-text-primary)] shadow-[var(--shadow-elevated)]"
        >
          {text}
        </span>
      )}
    </span>
  );
}

