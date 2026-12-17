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
import { PageHeader } from "@/components/ui/page-header";
import { GuidePanel } from "@/components/shared/guide-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";
import { StatCard } from "@/components/ui/stat-card";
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
      <PageHeader
        title={`“${dailyVerse.text}”`}
        description={`Lời Chúa hôm nay (${dailyVerse.reference}) • ${todayFormatted} • ${actor.user.full_name} (${actor.roles.map(formatRoleLabel).join(", ")})`}
        actions={
          <>
            {hasPermission(actor, "questions", "CREATE") && (
              <Link href="/questions">
                <Button size="sm">
                  <Plus className="h-4 w-4" />
                  Tạo câu hỏi
                </Button>
              </Link>
            )}
            {hasPermission(actor, "exams", "CREATE") && (
              <Link href="/exams/create">
                <Button size="sm" variant="outline">
                  <FilePlus2 className="h-4 w-4" />
                  Tạo đề thi
                </Button>
              </Link>
            )}
          </>
        }
      />

      <GuidePanel {...PAGE_GUIDES.dashboard} />

      {/* 6 Real KPI StatCards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Tổng câu hỏi"
          value={bank.questions.length}
          subtext={`${subjects.length} môn học`}
          icon={<Database className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          label="Đã phê duyệt"
          value={approvedCount}
          subtext="Ngân hàng chính thức"
          icon={<CheckCircle2 className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          label="Chờ duyệt"
          value={pendingCount}
          subtext="Đang trong hàng chờ"
          icon={<Clock className="h-5 w-5" />}
          tone="warning"
        />
        <StatCard
          label="Tổng đề thi"
          value={exams.length}
          subtext="Đề thi đã tạo"
          icon={<Files className="h-5 w-5" />}
          tone="primary"
        />
        <StatCard
          label="Ngành & Lớp"
          value={`${sectorsCount} / ${actualClassesCount}`}
          subtext="Ngành / Lớp trực thuộc"
          icon={<Layers className="h-5 w-5" />}
          tone="neutral"
        />
        <StatCard
          label="Tài khoản"
          value={hasPermission(actor, "users", "VIEW") ? users.length : actor.roles.length}
          subtext={hasPermission(actor, "users", "VIEW") ? "Người dùng hệ thống" : "Vai trò được cấp"}
          icon={<Users className="h-5 w-5" />}
          tone="neutral"
        />
      </div>

      {/* Quick Actions & Activity Timeline */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle>Thao tác nhanh theo quyền</CardTitle>
            <CardDescription>
              Luồng chuẩn: Ngân hàng câu hỏi → Phê duyệt → Ma trận → Tạo &amp; Xuất đề thi.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-2.5 text-sm">
            {hasPermission(actor, "questions", "VIEW") && (
              <Link
                href="/questions"
                className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] p-3.5 transition-colors hover:bg-[var(--color-surface-subtle)]"
              >
                <div className="flex items-center gap-3">
                  <Database className="h-4 w-4 text-[var(--color-primary)]" />
                  <div>
                    <div className="font-medium text-[var(--color-text-primary)]">
                      Ngân hàng Câu hỏi &amp; Import Excel
                    </div>
                    <div className="text-xs text-[var(--color-text-secondary)]">
                      9 loại câu hỏi, xem trước, versioning tự động
                    </div>
                  </div>
                </div>
                <Badge variant="navy">{bank.questions.length}</Badge>
              </Link>
            )}

            {hasPermission(actor, "approvals", "VIEW") && (
              <Link
                href="/approvals"
                className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] p-3.5 transition-colors hover:bg-[var(--color-surface-subtle)]"
              >
                <div className="flex items-center gap-3">
                  <CheckSquare className="h-4 w-4 text-[var(--color-warning)]" />
                  <div>
                    <div className="font-medium text-[var(--color-text-primary)]">
                      Trung tâm Phê duyệt
                    </div>
                    <div className="text-xs text-[var(--color-text-secondary)]">
                      Phân cấp duyệt 1 cấp &amp; duyệt 2 cấp của Cha
                    </div>
                  </div>
                </div>
                <Badge variant={pendingCount > 0 ? "warning" : "success"}>
                  {pendingCount} chờ
                </Badge>
              </Link>
            )}

            {hasPermission(actor, "exams", "CREATE") && (
              <Link
                href="/exams/create"
                className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] p-3.5 transition-colors hover:bg-[var(--color-surface-subtle)]"
              >
                <div className="flex items-center gap-3">
                  <FilePlus2 className="h-4 w-4 text-[var(--color-success)]" />
                  <div>
                    <div className="font-medium text-[var(--color-text-primary)]">
                      Tạo Đề thi &amp; Xuất DOCX / PDF
                    </div>
                    <div className="text-xs text-[var(--color-text-secondary)]">
                      Tự động / Thủ công / Kết hợp • Nhiều mã đề 001–003
                    </div>
                  </div>
                </div>
                <Badge variant="success">{exams.length} đề</Badge>
              </Link>
            )}

            {hasPermission(actor, "reports", "VIEW") && (
              <Link
                href="/reports"
                className="flex items-center justify-between rounded-[var(--radius-md)] border border-[var(--color-border)] p-3.5 transition-colors hover:bg-[var(--color-surface-subtle)]"
              >
                <div className="flex items-center gap-3">
                  <BarChart3 className="h-4 w-4 text-[var(--color-primary)]" />
                  <div>
                    <div className="font-medium text-[var(--color-text-primary)]">
                      Báo cáo chuyên sâu &amp; Trợ lý AI
                    </div>
                    <div className="text-xs text-[var(--color-text-secondary)]">
                      8 báo cáo quản trị, xuất Excel &amp; phân tích đề cương
                    </div>
                  </div>
                </div>
                <Badge variant="muted">Excel</Badge>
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
              <ul className="divide-y divide-[var(--color-border)]/70 text-sm">
                {recentLogs.map((log) => (
                  <li
                    key={log.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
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
