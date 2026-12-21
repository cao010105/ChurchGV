"use client";

import React from "react";
import { Button } from "./button";
import { ChevronLeft, ChevronRight } from "lucide-react";

export const DEFAULT_PAGE_SIZE = 10;

export function paginateItems<T>(
  items: readonly T[],
  page: number,
  pageSize = DEFAULT_PAGE_SIZE
): {
  items: T[];
  total: number;
  page: number;
  totalPages: number;
} {
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    total,
    page: safePage,
    totalPages,
  };
}

interface PaginationProps {
  page: number;
  pageSize?: number;
  total: number;
  onPageChange: (nextPage: number) => void;
  disabled?: boolean;
}

export function Pagination({
  page,
  pageSize = DEFAULT_PAGE_SIZE,
  total,
  onPageChange,
  disabled = false,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startItem = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(safePage * pageSize, total);

  if (total === 0) return null;

  const pageNumbers: Array<number | "..."> = [];
  for (let p = 1; p <= totalPages; p++) {
    if (
      p === 1 ||
      p === totalPages ||
      (p >= safePage - 1 && p <= safePage + 1)
    ) {
      pageNumbers.push(p);
    } else if (pageNumbers[pageNumbers.length - 1] !== "...") {
      pageNumbers.push("...");
    }
  }

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-4 text-xs text-[var(--color-text-secondary)]">
      <div>
        Hiển thị{" "}
        <strong className="text-[var(--color-text-primary)]">
          {startItem}-{endItem}
        </strong>{" "}
        / <strong className="text-[var(--color-text-primary)]">{total}</strong>{" "}
        mục (Trang {safePage}/{totalPages})
      </div>

      <div className="flex items-center gap-1">
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled || safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Trang trước"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Trước</span>
        </Button>

        {pageNumbers.map((item, idx) =>
          item === "..." ? (
            <span key={`dots_${idx}`} className="px-2">
              ...
            </span>
          ) : (
            <Button
              key={item}
              type="button"
              size="sm"
              variant={item === safePage ? "default" : "outline"}
              disabled={disabled}
              onClick={() => onPageChange(item)}
              className="min-w-8 px-2"
            >
              {item}
            </Button>
          )
        )}

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled || safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Trang sau"
        >
          <span className="hidden sm:inline">Sau</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

