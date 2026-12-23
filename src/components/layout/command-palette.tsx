"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { NavItem } from "@/lib/navigation";
import { ArrowRight, Search, X } from "lucide-react";

interface CommandPaletteProps {
  items: NavItem[];
}

export function CommandPalette({ items }: CommandPaletteProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.group.toLowerCase().includes(q) ||
        i.href.toLowerCase().includes(q)
    );
  }, [items, query]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query, open]);

  function navigateTo(href: string) {
    setOpen(false);
    setQuery("");
    router.push(href);
  }

  function handleInputKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((prev) =>
        filtered.length > 0 ? (prev + 1) % filtered.length : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((prev) =>
        filtered.length > 0
          ? (prev - 1 + filtered.length) % filtered.length
          : 0
      );
    } else if (e.key === "Enter" && filtered[selectedIdx]) {
      e.preventDefault();
      navigateTo(filtered[selectedIdx].href);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden h-9 items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)]/80 px-3 text-xs text-[var(--color-text-secondary)] shadow-2xs transition-all hover:border-[var(--color-primary)]/40 hover:text-[var(--color-text-primary)] md:inline-flex cursor-pointer"
        title="Tìm nhanh chức năng (Ctrl + K)"
        aria-label="Tìm nhanh chức năng"
      >
        <Search className="h-3.5 w-3.5" />
        <span>Tìm nhanh...</span>
        <kbd className="rounded border border-[var(--color-border)] bg-[var(--color-surface-subtle)] px-1.5 py-0.5 font-sans text-[10px] font-semibold">
          Ctrl K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 p-4 pt-[12vh] backdrop-blur-sm"
          style={{ animation: "ntfFadeIn 150ms ease-out" }}
          onClick={() => setOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Tìm nhanh chức năng"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]/95 shadow-[var(--shadow-elevated)] backdrop-blur-xl"
            style={{ animation: "ntfScaleIn 180ms cubic-bezier(0.22, 1, 0.36, 1)" }}
          >
            <div className="flex items-center gap-2.5 border-b border-[var(--color-border)] px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-[var(--color-primary)]" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleInputKeyDown}
                placeholder="Gõ tên chức năng (VD: Ngân hàng, Đề cương, Ma trận, Tạo đề...)"
                className="w-full bg-transparent text-sm text-[var(--color-text-primary)] outline-none placeholder:text-[var(--color-text-secondary)]/70"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Đóng tìm kiếm"
                className="rounded-lg p-1 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-80 overflow-y-auto p-2">
              {filtered.length === 0 ? (
                <div className="py-8 text-center text-xs text-[var(--color-text-secondary)]">
                  Không tìm thấy chức năng phù hợp với &ldquo;{query}&rdquo;.
                </div>
              ) : (
                <ul className="space-y-1">
                  {filtered.map((item, idx) => {
                    const active = idx === selectedIdx;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onMouseEnter={() => setSelectedIdx(idx)}
                          onClick={() => navigateTo(item.href)}
                          className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer ${
                            active
                              ? "bg-[var(--color-primary-soft)] text-[var(--color-primary)]"
                              : "text-[var(--color-text-primary)] hover:bg-[var(--color-surface-subtle)]"
                          }`}
                        >
                          <div>
                            <div className="font-medium">{item.label}</div>
                            <div className="text-[11px] text-[var(--color-text-secondary)]">
                              {item.group}
                            </div>
                          </div>
                          <ArrowRight className="h-3.5 w-3.5 shrink-0 opacity-60" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

