"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { ClassRecord } from "@/types/domain";
import type { ClassItemDTO } from "@/modules/classes/application/department-class-service";
import { cn } from "@/lib/utils";
import { Loader2, AlertCircle } from "lucide-react";

export interface DepartmentClassSelectorProps {
  departmentId: string;
  classId: string;
  onDepartmentChange: (departmentId: string) => void;
  onClassChange: (classId: string) => void;
  /** Optional SSR list of classes (both SECTOR and CLASS) to render active Departments immediately without extra network wait. */
  allClasses?: ClassRecord[];
  /** "form" enforces picking Department -> Class; "filter" allows "Tất cả ngành" and "Tất cả lớp trong ngành". */
  mode?: "form" | "filter";
  disabled?: boolean;
  required?: boolean;
  showLabels?: boolean;
  className?: string;
}

/**
 * Standardized reusable hierarchical selector: Ngành (Department) → Lớp (Class).
 * Enforces:
 * 1. Class dropdown is disabled until a Department is selected.
 * 2. Selecting a Department fetches active child classes via GET /api/classes?departmentId=...
 * 3. Changing Department immediately clears the selected Class and never displays classes of the old Department.
 * 4. If a Department has no active Classes, displays exact guidance and keeps Class disabled.
 */
export function DepartmentClassSelector({
  departmentId,
  classId,
  onDepartmentChange,
  onClassChange,
  allClasses = [],
  mode = "form",
  disabled = false,
  required = false,
  showLabels = true,
  className,
}: DepartmentClassSelectorProps) {
  const [departments, setDepartments] = useState<ClassRecord[]>(() =>
    allClasses.filter((c) => c.node_type === "SECTOR" && c.status === "ACTIVE")
  );
  const [childClasses, setChildClasses] = useState<ClassItemDTO[]>([]);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const requestSeq = useRef(0);

  // Sync SSR departments if prop updates
  useEffect(() => {
    const activeDepts = allClasses.filter(
      (c) => c.node_type === "SECTOR" && c.status === "ACTIVE"
    );
    if (activeDepts.length > 0) {
      setDepartments(activeDepts);
    }
  }, [allClasses]);

  // If no SSR departments provided, fetch active departments from backend
  useEffect(() => {
    if (departments.length > 0) return;
    let cancelled = false;
    fetch("/api/classes?type=departments")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.departments) {
          setDepartments(data.departments);
        }
      })
      .catch(() => {
        // Ignore silent prefetch error
      });
    return () => {
      cancelled = true;
    };
  }, [departments.length]);

  // Edit-mode auto-resolution: if classId is pre-populated without departmentId, resolve parent_id
  useEffect(() => {
    if (classId && !departmentId && allClasses.length > 0) {
      const matched = allClasses.find(
        (c) => c.id === classId && c.node_type === "CLASS" && c.parent_id
      );
      if (matched) {
        onDepartmentChange(matched.parent_id);
      }
    }
  }, [classId, departmentId, allClasses, onDepartmentChange]);

  // Fetch active child classes strictly for the currently selected departmentId
  useEffect(() => {
    const seq = ++requestSeq.current;
    setLoadError(null);

    if (!departmentId) {
      setChildClasses([]);
      setLoadingClasses(false);
      return;
    }

    // Clear previous department's classes immediately so stale options NEVER flash
    setChildClasses([]);
    setLoadingClasses(true);

    const controller = new AbortController();
    fetch(`/api/classes?departmentId=${encodeURIComponent(departmentId)}`, {
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error ?? "Không thể tải danh sách lớp.");
        }
        return (data.classes ?? []) as ClassItemDTO[];
      })
      .then((list) => {
        if (seq !== requestSeq.current) return;
        // Double-guard: only keep classes matching this departmentId
        const filtered = list.filter((c) => c.departmentId === departmentId);
        setChildClasses(filtered);
        // If currently selected classId is not in the newly loaded list, clear it
        if (classId && !filtered.some((c) => c.id === classId)) {
          onClassChange("");
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted || seq !== requestSeq.current) return;
        setLoadError(
          err instanceof Error ? err.message : "Lỗi tải danh sách lớp."
        );
      })
      .finally(() => {
        if (seq === requestSeq.current) {
          setLoadingClasses(false);
        }
      });

    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [departmentId]);

  const handleDeptChange = (nextDeptId: string) => {
    // Rule 3: Immediately clear selected class before loading new department's classes
    if (classId) {
      onClassChange("");
    }
    setChildClasses([]);
    onDepartmentChange(nextDeptId);
  };

  const hasNoClasses =
    Boolean(departmentId) &&
    !loadingClasses &&
    !loadError &&
    childClasses.length === 0;

  const isClassSelectDisabled =
    disabled || !departmentId || loadingClasses || hasNoClasses;

  const classPlaceholder = useMemo(() => {
    if (!departmentId) return "Vui lòng chọn ngành trước";
    if (loadingClasses) return "Đang tải danh sách lớp...";
    if (hasNoClasses) return "Ngành này chưa có lớp";
    return mode === "filter" ? "Tất cả lớp trong ngành" : "Vui lòng chọn lớp";
  }, [departmentId, loadingClasses, hasNoClasses, mode]);

  return (
    <div className={cn("grid gap-3 sm:grid-cols-2", className)}>
      {/* Bước 1: Chọn Ngành */}
      <div className="min-w-0">
        {showLabels && (
          <label className="mb-1 block text-xs font-medium text-[var(--color-text-primary)]">
            Chọn ngành {required && mode === "form" && <span className="text-[var(--color-danger)]">*</span>}
          </label>
        )}
        <select
          aria-label="Chọn ngành"
          value={departmentId}
          disabled={disabled}
          required={required && mode === "form"}
          onChange={(e) => handleDeptChange(e.target.value)}
          className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text-primary)] transition-colors focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/20 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <option value="">
            {mode === "filter" ? "Tất cả ngành" : "Vui lòng chọn ngành"}
          </option>
          {departments.map((dept) => (
            <option key={dept.id} value={dept.id}>
              {dept.name} ({dept.code})
            </option>
          ))}
        </select>
      </div>

      {/* Bước 2: Chọn Lớp thuộc Ngành */}
      <div className="min-w-0">
        {showLabels && (
          <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-[var(--color-text-primary)]">
            <span>
              Chọn lớp {required && mode === "form" && <span className="text-[var(--color-danger)]">*</span>}
            </span>
            {loadingClasses && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--color-primary)]" />
            )}
          </label>
        )}
        <select
          aria-label="Chọn lớp"
          value={classId}
          disabled={isClassSelectDisabled}
          required={required && mode === "form"}
          onChange={(e) => onClassChange(e.target.value)}
          className="h-10 w-full rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-text-primary)] transition-colors focus:border-[var(--color-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--color-primary)]/20 disabled:cursor-not-allowed disabled:bg-[var(--color-surface-subtle)] disabled:opacity-70"
        >
          <option value="">{classPlaceholder}</option>
          {childClasses.map((cls) => (
            <option key={cls.id} value={cls.id}>
              {cls.name} ({cls.code})
            </option>
          ))}
        </select>

        {/* Contextual helper / empty / error feedback */}
        {!departmentId && mode === "form" && (
          <p className="mt-1 text-[11px] text-[var(--color-text-secondary)]">
            Vui lòng chọn ngành trước
          </p>
        )}
        {hasNoClasses && (
          <p
            role="status"
            className="mt-1 flex items-start gap-1 text-[11px] font-medium text-[var(--color-warning)]"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              Ngành này hiện chưa có lớp. Vui lòng liên hệ Admin để tạo lớp.
            </span>
          </p>
        )}
        {loadError && (
          <p
            role="alert"
            className="mt-1 flex items-start gap-1 text-[11px] text-[var(--color-danger)]"
          >
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{loadError}</span>
          </p>
        )}
      </div>
    </div>
  );
}

