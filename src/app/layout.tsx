import type { Metadata } from "next";
import { Be_Vietnam_Pro, Inter } from "next/font/google";
import { GlobalNotificationProvider } from "@/components/notifications/global-notification-provider";
import { MotionPreferenceProvider } from "@/components/ui/motion-primitives";
import "./globals.css";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-be-vietnam",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title:
    process.env.NEXT_PUBLIC_APP_NAME &&
    process.env.NEXT_PUBLIC_APP_NAME !== "CHURCH EXAM SYSTEM"
      ? process.env.NEXT_PUBLIC_APP_NAME
      : "CHURCH GV",
  description:
    "Hệ thống quản lý ngân hàng câu hỏi, quy trình phê duyệt và tạo đề thi dành cho nhà thờ.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/logo.png", type: "image/png" },
    ],
    apple: "/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="vi"
      suppressHydrationWarning
      className={`${beVietnamPro.variable} ${inter.variable}`}
    >
      <body
        suppressHydrationWarning
        className="min-h-screen bg-[var(--color-background)] text-[var(--color-text-primary)] antialiased"
      >
        <MotionPreferenceProvider>
          <GlobalNotificationProvider>{children}</GlobalNotificationProvider>
        </MotionPreferenceProvider>
      </body>
    </html>
  );
}
