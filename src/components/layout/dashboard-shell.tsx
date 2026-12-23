"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpenCheck,
  Menu,
  X,
  LogOut,
  UserCircle2,
  LayoutDashboard,
  Database,
  FileQuestion,
  CheckSquare,
  Layers,
  BookMarked,
  CalendarRange,
  FileText,
  Grid3x3,
  FilePlus2,
  Files,
  BarChart3,
  ScrollText,
  Users,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  ChevronRight,
  Sparkles,
} from "lucide-react";
import type { NavItem } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import type { RoleCode } from "@/types/domain";
import { Badge } from "@/components/ui/badge";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { CommandPalette } from "@/components/layout/command-palette";
import { useMotionPreference } from "@/components/ui/motion-primitives";
import { formatRoleLabel } from "@/lib/ui/labels";

const AmbientParticleCanvas = dynamic(
  () =>
    import("@/components/3d/ambient-particle-canvas").then(
      (m) => m.AmbientParticleCanvas
    ),
  { ssr: false }
);

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  overview: LayoutDashboard,
  "ai-center": Sparkles,
  questions: Database,
  "my-questions": FileQuestion,
  approvals: CheckSquare,
  classes: Layers,
  subjects: BookMarked,
  curriculum: CalendarRange,
  outlines: FileText,
  blueprints: Grid3x3,
  "exams-create": FilePlus2,
  exams: Files,
  reports: BarChart3,
  "audit-logs": ScrollText,
  admin: Users,
  settings: Settings,
};

interface DashboardShellProps {
  appName: string;
  user: {
    fullName: string;
    email: string;
    roles: RoleCode[];
  };
  items: NavItem[];
  signOutAction: () => Promise<void>;
  children: React.ReactNode;
}

export function DashboardShell({
  appName,
  user,
  items,
  signOutAction,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const { reducedMotion, toggleReducedMotion } = useMotionPreference();

  useEffect(() => {
    const saved = localStorage.getItem("church_exam_sidebar_collapsed");
    if (saved === "true") setCollapsed(true);
  }, []);

  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem("church_exam_sidebar_collapsed", String(next));
  }

  const groups = Array.from(new Set(items.map((i) => i.group)));
  const currentItem =
    items.find((i) =>
      i.href === "/"
        ? pathname === "/"
        : pathname === i.href || pathname.startsWith(`${i.href}/`)
    ) ?? null;

  const initials = user.fullName
    .replace(/\([^)]*\)/g, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  const renderNav = (isCollapsed: boolean) => (
    <nav
      aria-label="Điều hướng chính"
      className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
    >
      {groups.map((group) => (
        <div key={group}>
          {!isCollapsed && (
            <div className="mb-1.5 px-3 text-[11px] font-semibold tracking-wide text-[var(--color-text-secondary)]/80">
              {group}
            </div>
          )}
          <div className="space-y-1">
            {items
              .filter((i) => i.group === group)
              .map((item) => {
                const Icon = ICON_MAP[item.id] ?? LayoutDashboard;
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href ||
                      pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.id}
                    href={item.href}
                    title={isCollapsed ? item.label : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={cn(
                      "group relative flex items-center rounded-[var(--radius-md)] px-3 py-2 text-sm font-medium transition-all duration-150",
                      isCollapsed ? "justify-center px-2" : "gap-2.5",
                      active
                        ? "bg-gradient-to-r from-[var(--color-primary-soft)] to-[var(--color-primary-soft)]/40 text-[var(--color-primary)] font-semibold shadow-2xs ring-1 ring-[var(--color-primary)]/15"
                        : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text-primary)]"
                    )}
                  >
                    {active && !isCollapsed && (
                      <span className="absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[var(--color-primary)]" />
                    )}
                    <Icon
                      className={cn(
                        "h-[18px] w-[18px] shrink-0 transition-transform duration-150",
                        !active && "group-hover:scale-105"
                      )}
                    />
                    {!isCollapsed && <span className="truncate">{item.label}</span>}
                  </Link>
                );
              })}
          </div>
        </div>
      ))}
    </nav>
  );

  return (
    <div className="relative flex min-h-screen w-full bg-[var(--color-background)] text-[var(--color-text-primary)]">
      <AmbientParticleCanvas />
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={cn(
          "sticky top-0 hidden h-screen shrink-0 flex-col border-r border-[var(--color-border)]/80 bg-[var(--color-surface)]/80 backdrop-blur-xl transition-[width] duration-200 lg:flex",
          collapsed ? "w-[76px]" : "w-[264px]"
        )}
      >
        <div
          className={cn(
            "flex h-16 items-center border-b border-[var(--color-border)] px-4",
            collapsed ? "justify-center" : "justify-between"
          )}
        >
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2.5"
            title={appName}
          >
            <img
              src="/logo.png"
              alt="Logo ChurchGV"
              className="float-3d h-9 w-9 shrink-0 rounded-[var(--radius-md)] object-cover shadow-md ring-2 ring-[var(--color-primary)]/20"
            />
            {!collapsed && (
              <div className="min-w-0">
                <div className="truncate text-sm font-bold tracking-tight text-[var(--color-text-primary)]">
                  {appName}
                </div>
                <div className="truncate text-[11px] text-[var(--color-text-secondary)]">
                  Ban Giáo Lý
                </div>
              </div>
            )}
          </Link>
          {!collapsed && (
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Thu gọn thanh bên"
              aria-label="Thu gọn thanh bên"
              className="rounded-lg p-1.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text-primary)] cursor-pointer"
            >
              <PanelLeftClose className="h-4 w-4" />
            </button>
          )}
        </div>

        {renderNav(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[var(--color-surface)] shadow-xl">
            <div className="flex h-16 items-center justify-between border-b border-[var(--color-border)] px-4">
              <div className="flex items-center gap-2.5">
                <img
                  src="/logo.png"
                  alt="Logo ChurchGV"
                  className="h-8 w-8 shrink-0 rounded-lg object-cover"
                />
                <span className="truncate text-sm font-bold text-[var(--color-text-primary)]">
                  {appName}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Đóng menu"
                className="rounded-lg p-1.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNav(false)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[var(--color-border)]/70 bg-[var(--color-surface)]/75 px-4 backdrop-blur-xl lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5">
            {collapsed && (
              <button
                type="button"
                onClick={toggleCollapsed}
                title="Mở rộng thanh bên"
                aria-label="Mở rộng thanh bên"
                className="hidden rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-2 text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text-primary)] lg:inline-flex cursor-pointer"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)] lg:hidden"
              aria-label="Mở menu điều hướng"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Breadcrumb */}
            <nav
              aria-label="Breadcrumb"
              className="flex min-w-0 items-center gap-1.5 text-xs text-[var(--color-text-secondary)]"
            >
              <Link
                href="/"
                className="hidden hover:text-[var(--color-text-primary)] sm:inline"
              >
                Trang chủ
              </Link>
              {currentItem && currentItem.href !== "/" && (
                <>
                  <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 sm:inline" />
                  <span className="hidden md:inline">{currentItem.group}</span>
                  <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 md:inline" />
                  <span className="truncate font-semibold text-[var(--color-text-primary)]">
                    {currentItem.label}
                  </span>
                </>
              )}
              {(!currentItem || currentItem.href === "/") && (
                <span className="font-semibold text-[var(--color-text-primary)] sm:hidden">
                  Tổng quan
                </span>
              )}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            <CommandPalette items={items} />

            <button
              type="button"
              onClick={toggleReducedMotion}
              title={
                reducedMotion
                  ? "Bật hiệu ứng 3D & chuyển động"
                  : "Tắt hiệu ứng 3D / Giảm chuyển động"
              }
              aria-label="Bật hoặc tắt hiệu ứng 3D và chuyển động"
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] border px-2.5 text-xs font-medium transition-colors cursor-pointer",
                reducedMotion
                  ? "border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)]"
                  : "border-[var(--color-primary)]/30 bg-[var(--color-primary-soft)] text-[var(--color-primary)] hover:bg-[var(--color-primary)]/15"
              )}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden xl:inline">
                {reducedMotion ? "3D: Tắt" : "3D: Bật"}
              </span>
            </button>

            <ThemeToggle />

            <div className="hidden items-center gap-2.5 border-l border-[var(--color-border)] pl-3 sm:flex">
              <div className="flex h-8.5 w-8.5 items-center justify-center rounded-full bg-gradient-to-br from-[var(--color-primary)] to-indigo-600 text-xs font-bold text-white shadow-xs">
                {initials || "U"}
              </div>
              <div className="text-left leading-tight">
                <div className="max-w-[160px] truncate text-xs font-semibold text-[var(--color-text-primary)]">
                  {user.fullName}
                </div>
                <Badge variant="navy" className="mt-0.5 text-[10px]">
                  {formatRoleLabel(user.roles[0] ?? "")}
                </Badge>
              </div>
            </div>

            <Link
              href="/profile"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text-primary)]"
              title="Hồ sơ cá nhân"
              aria-label="Hồ sơ cá nhân"
            >
              <UserCircle2 className="h-4 w-4" />
            </Link>

            <form action={signOutAction}>
              <button
                type="submit"
                className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text-primary)] cursor-pointer"
                title="Đăng xuất"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Đăng xuất</span>
              </button>
            </form>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6 lg:p-8">
          <div key={pathname} className={cn(!reducedMotion && "page-reveal")}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
