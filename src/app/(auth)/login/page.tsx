import Link from "next/link";
import { signIn } from "@/auth";
import { BookOpenCheck, ShieldCheck, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ImmersiveBackground } from "@/components/3d/immersive-background";

const ERROR_MESSAGES: Record<string, string> = {
  AccountDisabled:
    "Tài khoản của bạn đang bị khóa hoặc tạm ngưng. Vui lòng liên hệ Quản trị viên Ban Giáo lý.",
  MissingEmail:
    "Không nhận được địa chỉ email hợp lệ từ Google. Vui lòng thử lại.",
  AuthSystemError:
    "Hệ thống xác thực đang gặp sự cố kết nối dữ liệu. Vui lòng kiểm tra cấu hình Google Sheets hoặc thử lại sau.",
  OAuthSignin: "Không thể khởi tạo phiên đăng nhập Google. Vui lòng thử lại.",
  OAuthCallback: "Xác thực Google không thành công. Vui lòng thử lại.",
  AccessDenied: "Yêu cầu đăng nhập bị từ chối.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const errorMessage = params.error
    ? (ERROR_MESSAGES[params.error] ??
      "Đăng nhập thất bại. Vui lòng kiểm tra tài khoản Google và thử lại.")
    : null;
  const appName =
    process.env.NEXT_PUBLIC_APP_NAME &&
    process.env.NEXT_PUBLIC_APP_NAME !== "CHURCH EXAM SYSTEM"
      ? process.env.NEXT_PUBLIC_APP_NAME
      : "CHURCH GV";
  const showLocalDevLogin =
    process.env.NODE_ENV !== "production" &&
    process.env.ENABLE_LOCAL_DEV_LOGIN === "true";

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[var(--color-background)] px-4 py-12">
      <ImmersiveBackground variant="login" />
      {/* 4D Animated Aurora Orbs */}
      <div className="orb-drift pointer-events-none absolute -left-24 -top-24 h-[420px] w-[420px] rounded-full bg-[var(--color-primary)]/18 blur-3xl" />
      <div className="orb-drift pointer-events-none absolute -bottom-24 -right-24 h-[420px] w-[420px] rounded-full bg-indigo-500/18 blur-3xl" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(45,85,214,0.08)_1px,transparent_1px)] [background-size:24px_24px] opacity-50" />

      {/* Floating 3D Transparent Cross & Bible */}
      <img
        src="/images/3d-bible.png"
        alt=""
        aria-hidden="true"
        className="float-3d pointer-events-none absolute left-[6%] top-[18%] hidden w-44 select-none opacity-90 drop-shadow-[0_22px_32px_rgba(30,64,175,0.28)] lg:block xl:left-[12%] xl:w-52"
      />
      <img
        src="/images/3d-cross.png"
        alt=""
        aria-hidden="true"
        className="float-3d pointer-events-none absolute bottom-[14%] right-[7%] hidden w-32 select-none opacity-90 drop-shadow-[0_22px_32px_rgba(30,64,175,0.28)] lg:block xl:right-[13%] xl:w-40"
        style={{ animationDelay: "1.2s" }}
      />

      <div className="card-3d relative w-full max-w-md rounded-2xl border border-[var(--color-border)]/80 bg-[var(--color-surface)]/85 p-8 shadow-[var(--shadow-elevated)] backdrop-blur-xl">
        {/* Brand */}
        <div className="flex flex-col items-center text-center">
          <div className="float-3d mb-4 rounded-2xl bg-gradient-to-br from-[var(--color-primary)]/20 via-indigo-500/20 to-cyan-400/20 p-2 shadow-lg ring-1 ring-[var(--color-primary)]/30">
            <img
              src="/logo.png"
              alt="Logo ChurchGV"
              className="h-16 w-16 rounded-xl object-cover shadow-sm"
            />
          </div>
          <h1 className="bg-gradient-to-r from-[var(--color-text-primary)] via-[var(--color-primary)] to-indigo-600 bg-clip-text text-2xl font-bold tracking-tight text-transparent">
            {appName}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
            Ngân hàng câu hỏi, quy trình và tạo đề thi chuẩn mực dành cho nhà
            thờ Gò Vấp - Dev Trưởng Cao Bá Thiên
          </p>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-2.5 rounded-[var(--radius-md)] border border-[var(--color-danger)]/30 bg-[var(--color-danger-soft)] p-3.5 text-sm text-[var(--color-danger)]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Google Login */}
        <form
          className="mt-7"
          action={async () => {
            "use server";
            await signIn("google", { redirectTo: "/" });
          }}
        >
          <Button type="submit" size="lg" className="w-full">
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.18v2.98h5.27c-.23 1.47-1.69 4.31-5.27 4.31-3.17 0-5.76-2.63-5.76-5.88s2.59-5.88 5.76-5.88c1.81 0 3.02.77 3.71 1.44l2.53-2.44C16.78 4.1 14.69 3.2 12.17 3.2 7.09 3.2 3 7.29 3 12.51s4.09 9.31 9.17 9.31c5.29 0 8.81-3.72 8.81-8.97 0-.6-.06-1.06-.15-1.75Z"
              />
            </svg>
            Đăng nhập bằng Google
          </Button>
        </form>

        {/* Local Dev Quick Login */}
        {showLocalDevLogin && (
          <div className="mt-6 rounded-[var(--radius-md)] border border-[var(--color-warning)]/30 bg-[var(--color-warning-soft)] p-4">
            <div className="text-xs font-semibold text-[var(--color-warning)]">
              Chế độ kiểm thử cục bộ (Local Dev)
            </div>
            <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
              Dùng để kiểm tra nhanh phân quyền &amp; nghiệp vụ khi chưa cấu hình
              Google OAuth. Tự động tắt hoàn toàn trên môi trường Production.
            </p>
            <div className="mt-3 grid gap-2">
              <form
                action={async () => {
                  "use server";
                  await signIn("local-dev", {
                    email:
                      process.env.BOOTSTRAP_SUPER_ADMIN_EMAIL ||
                      "admin@church.local",
                    name: "Super Admin (Local Test)",
                    redirectTo: "/",
                  });
                }}
              >
                <Button type="submit" variant="outline" size="sm" className="w-full">
                  Đăng nhập thử: Super Admin (admin@church.local)
                </Button>
              </form>
              <form
                action={async () => {
                  "use server";
                  await signIn("local-dev", {
                    email: "giaolyvien@church.local",
                    name: "Giáo lý viên (Local Test)",
                    redirectTo: "/",
                  });
                }}
              >
                <Button type="submit" variant="outline" size="sm" className="w-full">
                  Đăng nhập thử: Giáo viên / Huynh trưởng
                </Button>
              </form>
            </div>
          </div>
        )}

        {/* Security Note */}
        <div className="mt-6 flex items-start gap-2.5 rounded-[var(--radius-md)] bg-[var(--color-surface-subtle)] p-3 text-xs text-[var(--color-text-secondary)]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-primary)]" />
          <span>
            Xác thực an toàn qua Google OAuth 2.0. Hệ thống không lưu mật khẩu
            Google của bạn. Quyền quản trị chỉ do Ban Giáo lý cấp trực tiếp.
          </span>
        </div>

        {/* Legal */}
        <div className="mt-6 flex items-center justify-center gap-4 border-t border-[var(--color-border)] pt-5 text-xs text-[var(--color-text-secondary)]">
          <Link href="/privacy" className="hover:text-[var(--color-text-primary)] hover:underline">
            Chính sách quyền riêng tư
          </Link>
          <span>•</span>
          <Link href="/terms" className="hover:text-[var(--color-text-primary)] hover:underline">
            Điều khoản sử dụng
          </Link>
        </div>
      </div>
    </main>
  );
}
