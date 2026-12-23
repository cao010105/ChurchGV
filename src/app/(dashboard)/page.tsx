import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { assertActiveActor, hasPermission } from "@/lib/rbac/authorization";
import { listClassesForActor } from "@/lib/services/class-service";
import { listSubjectsForActor } from "@/lib/services/subject-service";
import { listUsersWithAccess } from "@/lib/services/user-service";
import { questionsRepo } from "@/lib/db/question-repositories";
import { examsRepo } from "@/lib/db/exam-repositories";
import { auditRepo } from "@/lib/db/repositories";
import {
  formatAuditAction,
  formatAuditDetails,
  formatAuditEntity,
} from "@/lib/audit/format-audit";
import { formatRoleLabel } from "@/lib/ui/labels";
import { getDailyBibleVerse } from "@/lib/constants/daily-verses";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GuidePanel } from "@/components/shared/guide-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";
import { StatCard } from "@/components/ui/stat-card";
import { MagneticButton } from "@/components/ui/motion-primitives";
import {
  Database,
  CheckCircle2,
  Clock,
  Files,
  Layers,
  Users,
  Plus,
  CheckSquare,
  FilePlus2,
  BarChart3,
  BookOpen,
  ArrowUpRight,
  XCircle,
} from "lucide-react";

export default async function DashboardOverviewPage() {
  const rawActor = await getCurrentActor();
  if (!rawActor) redirect("/login");
  const actor = assertActiveActor(rawActor);

  const [classes, subjects, users, bank, exams, recentLogs] = await Promise.all([
    hasPermission(actor, "classes", "VIEW") ? listClassesForActor(actor) : [],
    hasPermission(actor, "subjects", "VIEW") ? listSubjectsForActor(actor) : [],
    hasPermission(actor, "users", "VIEW") ? listUsersWithAccess(actor) : [],
    hasPermission(actor, "questions", "VIEW")
      ? questionsRepo.loadBankSnapshot()
      : { questions: [], versions: [], options: [], submissions: [], approvals: [] },
    hasPermission(actor, "exams", "VIEW") ? examsRepo.listExams() : [],
    hasPermission(actor, "audit", "VIEW_AUDIT") ? auditRepo.listRecent(8) : [],
  ]);

  const approvedCount = bank.questions.filter((q) => q.status === "APPROVED").length;
  const pendingCount = bank.submissions.filter((s) => s.status === "PENDING").length;
  const rejectedCount = bank.questions.filter((q) => q.status === "REJECTED").length;
  const sectorsCount = classes.filter((c) => c.node_type === "SECTOR").length;
  const actualClassesCount = classes.filter((c) => c.node_type === "CLASS").length;

  const now = new Date();
  const dailyVerse = getDailyBibleVerse(now);
  const todayFormatted = new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "long",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(now);

  return (
    <div className="space-y-6">
      {/* 4D Aurora Hero Banner: Daily Bible Verse */}
      <section className="aurora-4d relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#172554] via-[#2d55d6] to-[#6366f1] p-6 text-white shadow-[0_20px_50px_-12px_rgba(45,85,214,0.45)] ring-1 ring-white/20 sm:p-7">
        <div className="orb-drift pointer-events-none absolute -right-12 -top-12 h-64 w-64 rounded-full bg-cyan-300/20 blur-3xl" />
        <div className="orb-drift pointer-events-none absolute -bottom-16 left-1/4 h-56 w-56 rounded-full bg-indigo-300/20 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.12)_1px,transparent_1px)] [background-size:20px_20px] opacity-30" />

        {/* 3D Sacred Cross & Open Bible floating on Hero */}
        <img
          src="/images/3d-bible.png"
          alt=""
          aria-hidden="true"
          className="float-3d pointer-events-none absolute -bottom-3 right-56 hidden w-36 select-none opacity-35 drop-shadow-[0_14px_24px_rgba(15,23,42,0.45)] lg:block"
        />
        <img
          src="/images/3d-cross.png"
          alt=""
          aria-hidden="true"
          className="float-3d pointer-events-none absolute -top-2 right-6 hidden w-24 select-none opacity-35 drop-shadow-[0_14px_24px_rgba(15,23,42,0.45)] lg:block"
          style={{ animationDelay: "1.4s" }}
        />
        <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="min-w-0 max-w-3xl space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3.5 py-1 text-xs font-medium text-blue-50 shadow-sm backdrop-blur-md">
              <BookOpen className="h-3.5 w-3.5" />
              <span>
                Lời Chúa hôm nay ({dailyVerse.reference}) - {todayFormatted}
              </span>
            </div>
            <h1 className="text-xl font-bold leading-snug tracking-tight sm:text-2xl">
              &ldquo;{dailyVerse.text}&rdquo;
            </h1>
            <p className="text-xs text-blue-100/90 sm:text-sm">
              Xin chào <strong className="text-white">{actor.user.full_name}</strong> ({actor.roles.map(formatRoleLabel).join(", ")})
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            {hasPermission(actor, "questions", "CREATE") && (
              <MagneticButton>
                <Link href="/questions">
                  <Button
                    size="sm"
                    className="bg-white text-[#1e3a8a] shadow-sm hover:bg-blue-50"
                  >
                    <Plus className="h-4 w-4" />
                    Tạo câu hỏi
                  </Button>
                </Link>
              </MagneticButton>
            )}
            {hasPermission(actor, "exams", "CREATE") && (
              <MagneticButton>
                <Link href="/exams/create">
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-white/30 bg-white/10 text-white backdrop-blur-xs hover:bg-white/20"
                  >
                    <FilePlus2 className="h-4 w-4" />
                    Tạo đề thi
                  </Button>
                </Link>
              </MagneticButton>
            )}
          </div>
        </div>
      </section>

      <GuidePanel {...PAGE_GUIDES.dashboard} />

      {/* 7 Real KPI StatCards (clickable + 3D tilt + animated counter) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        <StatCard
          label="Tổng câu hỏi"
          value={bank.questions.length}
          subtext={`${subjects.length} môn học`}
          icon={<Database className="h-5 w-5" />}
          tone="primary"
          href={hasPermission(actor, "questions", "VIEW") ? "/questions" : undefined}
        />
        <StatCard
          label="Đã phê duyệt"
          value={approvedCount}
          subtext="Ngân hàng chính thức"
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="success"
          href={hasPermission(actor, "questions", "VIEW") ? "/questions" : undefined}
        />
        <StatCard
          label="Chờ duyệt"
          value={pendingCount}
          subtext="Đang trong hàng chờ"
          icon={<Clock className="h-5 w-5" />}
          tone="warning"
          href={hasPermission(actor, "approvals", "VIEW") ? "/approvals" : undefined}
        />
        <StatCard
          label="Bị từ chối"
          value={rejectedCount}
          subtext="Cần rà soát lại"
          icon={<XCircle className="h-5 w-5" />}
          tone="danger"
          href={hasPermission(actor, "questions", "VIEW") ? "/questions" : undefined}
        />
        <StatCard
          label="Tổng đề thi"
          value={exams.length}
          subtext="Đề thi đã tạo"
          icon={<Files className="h-5 w-5" />}
          tone="primary"
          href={hasPermission(actor, "exams", "VIEW") ? "/exams" : undefined}
        />
        <StatCard
          label="Ngành & Lớp"
          value={`${sectorsCount} / ${actualClassesCount}`}
          subtext="Ngành / Lớp trực thuộc"
          icon={<Layers className="h-5 w-5" />}
          tone="neutral"
          href={hasPermission(actor, "classes", "VIEW") ? "/classes" : undefined}
        />
        <StatCard
          label="Tài khoản"
          value={hasPermission(actor, "users", "VIEW") ? users.length : actor.roles.length}
          subtext={hasPermission(actor, "users", "VIEW") ? "Người dùng hệ thống" : "Vai trò được cấp"}
          icon={<Users className="h-5 w-5" />}
          tone="neutral"
          href={hasPermission(actor, "users", "VIEW") ? "/admin" : "/profile"}
        />
      </div>

      {/* Real-Data Question Bank Progress Bar */}
      {bank.questions.length > 0 && (() => {
        const totalQ = bank.questions.length;
        const approvedPct = Math.round((approvedCount / totalQ) * 100);
        const pendingPct = Math.min(100 - approvedPct, Math.round((pendingCount / totalQ) * 100));
        const otherPct = Math.max(0, 100 - approvedPct - pendingPct);
        return (
          <Card className="overflow-hidden">
            <CardContent className="pt-5">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--color-text-primary)]">
                  Tỷ lệ sẵn sàng Ngân hàng Câu hỏi ({totalQ} câu)
                </span>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-[var(--color-text-secondary)]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                    Đã duyệt: <strong>{approvedCount}</strong> ({approvedPct}%)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
                    Chờ duyệt: <strong>{pendingCount}</strong> ({pendingPct}%)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
                    Nháp / Khác: <strong>{Math.max(0, totalQ - approvedCount - pendingCount)}</strong> ({otherPct}%)
                  </span>
                </div>
              </div>
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-[var(--color-surface-subtle)] p-0.5 ring-1 ring-[var(--color-border)]/70">
                {approvedPct > 0 && (
                  <div
                    className="h-full rounded-l-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-500"
                    style={{ width: `${approvedPct}%` }}
                  />
                )}
                {pendingPct > 0 && (
                  <div
                    className="h-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-500"
                    style={{ width: `${pendingPct}%` }}
                  />
                )}
                {otherPct > 0 && (
                  <div
                    className="h-full rounded-r-full bg-slate-300 dark:bg-slate-600 transition-all duration-500"
                    style={{ width: `${otherPct}%` }}
                  />
                )}
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {/* Quick Actions & Activity Timeline */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Thao tác nhanh theo quyền</CardTitle>
            <CardDescription>
              Luồng chuẩn: Ngân hàng câu hỏi → Phê duyệt → Ma trận → Tạo &amp; Xuất đề thi.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-3 pt-5 text-sm">
            {hasPermission(actor, "questions", "VIEW") && (
              <Link
                href="/questions"
                className="card-3d group flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 hover:border-[var(--color-primary)]/45"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                    <Database className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-semibold text-[var(--color-text-primary)]">
                      Ngân hàng Câu hỏi &amp; Import Excel
                    </div>
                    <div className="text-xs text-[var(--color-text-secondary)]">
                      9 loại câu hỏi, xem trước, versioning tự động
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="navy">{bank.questions.length}</Badge>
                  <ArrowUpRight className="h-4 w-4 text-[var(--color-text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--color-primary)]" />
                </div>
              </Link>
            )}

            {hasPermission(actor, "approvals", "VIEW") && (
              <Link
                href="/approvals"
                className="card-3d group flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 hover:border-[var(--color-warning)]/45"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-warning-soft)] text-[var(--color-warning)]">
                    <CheckSquare className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-semibold text-[var(--color-text-primary)]">
                      Trung tâm Phê duyệt
                    </div>
                    <div className="text-xs text-[var(--color-text-secondary)]">
                      Phân cấp duyệt 1 cấp &amp; duyệt 2 cấp của Cha
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={pendingCount > 0 ? "warning" : "success"}>
                    {pendingCount} chờ
                  </Badge>
                  <ArrowUpRight className="h-4 w-4 text-[var(--color-text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--color-warning)]" />
                </div>
              </Link>
            )}

            {hasPermission(actor, "exams", "CREATE") && (
              <Link
                href="/exams/create"
                className="card-3d group flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 hover:border-[var(--color-success)]/45"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-success-soft)] text-[var(--color-success)]">
                    <FilePlus2 className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-semibold text-[var(--color-text-primary)]">
                      Tạo Đề thi &amp; Xuất DOCX / PDF
                    </div>
                    <div className="text-xs text-[var(--color-text-secondary)]">
                      Tự động / Thủ công / Kết hợp - Nhiều mã đề 001-003
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="success">{exams.length} đề</Badge>
                  <ArrowUpRight className="h-4 w-4 text-[var(--color-text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--color-success)]" />
                </div>
              </Link>
            )}

            {hasPermission(actor, "reports", "VIEW") && (
              <Link
                href="/reports"
                className="card-3d group flex items-center justify-between rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5 hover:border-[var(--color-primary)]/45"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--color-primary-soft)] text-[var(--color-primary)]">
                    <BarChart3 className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-semibold text-[var(--color-text-primary)]">
                      Báo cáo chuyên sâu &amp; Trợ lý AI
                    </div>
                    <div className="text-xs text-[var(--color-text-secondary)]">
                      8 báo cáo quản trị, xuất Excel &amp; phân tích đề cương
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="muted">Excel</Badge>
                  <ArrowUpRight className="h-4 w-4 text-[var(--color-text-secondary)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--color-primary)]" />
                </div>
              </Link>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Hoạt động gần đây</CardTitle>
            <CardDescription>
              Nhật ký ghi nhận các thao tác đăng nhập, phê duyệt, tạo và xuất đề thi.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {recentLogs.length === 0 ? (
              <p className="py-6 text-center text-sm text-[var(--color-text-secondary)]">
                {hasPermission(actor, "audit", "VIEW_AUDIT")
                  ? "Chưa có bản ghi hoạt động nào."
                  : "Bạn chưa được cấp quyền xem nhật ký hệ thống."}
              </p>
            ) : (
              <ul className="relative space-y-1 pl-4 text-sm before:absolute before:bottom-3 before:left-1.5 before:top-3 before:w-px before:bg-[var(--color-border)]">
                {recentLogs.map((log) => (
                  <li
                    key={log.id}
                    className="relative flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2.5 transition-colors hover:bg-[var(--color-surface-subtle)]"
                  >
                    <span className="absolute -left-[13px] top-4 h-2.5 w-2.5 rounded-full bg-[var(--color-primary)] ring-4 ring-[var(--color-surface)]" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge variant="navy">{formatAuditAction(log.action)}</Badge>
                        <span className="truncate text-xs text-[var(--color-text-secondary)]">
                          {formatAuditEntity(log.entity_type)}
                        </span>
                      </div>
                      <div className="mt-0.5 truncate text-xs text-[var(--color-text-primary)]">
                        {formatAuditDetails(log)}
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-[var(--color-text-secondary)]">
                        {log.user_email}
                      </div>
                    </div>
                    <span className="shrink-0 text-xs text-[var(--color-text-secondary)]">
                      {new Date(log.created_at).toLocaleString("vi-VN")}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
