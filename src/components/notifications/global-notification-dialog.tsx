"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Loader2,
  X,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import type {
  ConfirmDialogPayload,
  NotificationType,
  QueuedNotification,
  ToastPayload,
} from "./types";

const TYPE_STYLES: Record<
  NotificationType,
  {
    iconBg: string;
    iconColor: string;
    borderAccent: string;
    statusBg: string;
    statusText: string;
  }
> = {
  SUCCESS: {
    iconBg: "bg-[var(--color-success-soft)]",
    iconColor: "text-[var(--color-success)]",
    borderAccent: "border-[var(--color-success)]/25",
    statusBg: "bg-[var(--color-success-soft)]",
    statusText: "text-[var(--color-success)]",
  },
  ERROR: {
    iconBg: "bg-[var(--color-danger-soft)]",
    iconColor: "text-[var(--color-danger)]",
    borderAccent: "border-[var(--color-danger)]/25",
    statusBg: "bg-[var(--color-danger-soft)]",
    statusText: "text-[var(--color-danger)]",
  },
  WARNING: {
    iconBg: "bg-[var(--color-warning-soft)]",
    iconColor: "text-[var(--color-warning)]",
    borderAccent: "border-[var(--color-warning)]/25",
    statusBg: "bg-[var(--color-warning-soft)]",
    statusText: "text-[var(--color-warning)]",
  },
  INFO: {
    iconBg: "bg-[var(--color-info-soft)]",
    iconColor: "text-[var(--color-info)]",
    borderAccent: "border-[var(--color-info)]/25",
    statusBg: "bg-[var(--color-info-soft)]",
    statusText: "text-[var(--color-info)]",
  },
  LOADING: {
    iconBg: "bg-[var(--color-primary-soft)]",
    iconColor: "text-[var(--color-primary)]",
    borderAccent: "border-[var(--color-primary)]/25",
    statusBg: "bg-[var(--color-primary-soft)]",
    statusText: "text-[var(--color-primary)]",
  },
};

function NotificationIcon({ type }: { type: NotificationType }) {
  switch (type) {
    case "SUCCESS":
      return <CheckCircle2 className="h-6 w-6" />;
    case "ERROR":
      return <XCircle className="h-6 w-6" />;
    case "WARNING":
      return <AlertTriangle className="h-6 w-6" />;
    case "LOADING":
      return <Loader2 className="h-6 w-6 animate-spin" />;
    default:
      return <Info className="h-6 w-6" />;
  }
}

export function GlobalNotificationDialog({
  notification,
  queuedCount,
  onDismiss,
}: {
  notification: QueuedNotification;
  queuedCount: number;
  onDismiss: () => void;
}) {
  const confirmBtnRef = useRef<HTMLButtonElement | null>(null);
  const style = TYPE_STYLES[notification.type];

  const requireAck =
    notification.requireAcknowledge ??
    (notification.type === "ERROR" ||
      notification.type === "WARNING" ||
      notification.type === "LOADING" ||
      Boolean(notification.actions && notification.actions.length > 0));

  // Focus confirm button for keyboard accessibility
  useEffect(() => {
    if (notification.type !== "LOADING") {
      confirmBtnRef.current?.focus();
    }
  }, [notification.id, notification.type]);

  // Controlled ESC key handling (blocked when requireAck or LOADING)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !requireAck && notification.type !== "LOADING") {
        onDismiss();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [requireAck, notification.type, onDismiss]);

  // Optional auto-close ONLY for non-critical SUCCESS/INFO without custom actions
  useEffect(() => {
    if (
      notification.autoCloseMs &&
      notification.autoCloseMs > 0 &&
      (notification.type === "SUCCESS" || notification.type === "INFO") &&
      (!notification.actions || notification.actions.length === 0)
    ) {
      const timer = setTimeout(onDismiss, notification.autoCloseMs);
      return () => clearTimeout(timer);
    }
  }, [notification, onDismiss]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="global-notification-title"
      aria-describedby="global-notification-desc"
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[2px] animate-[ntfFadeIn_150ms_ease-out]"
      onClick={() => {
        if (!requireAck && notification.type !== "LOADING") {
          onDismiss();
        }
      }}
    >
      <div
        className={`relative w-full max-w-md rounded-2xl border ${style.borderAccent} bg-[var(--color-surface)] p-5 shadow-[var(--shadow-elevated)] animate-[ntfScaleIn_180ms_ease-out] sm:p-6`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close X (hidden while LOADING) */}
        {notification.type !== "LOADING" && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Đóng thông báo"
            className="absolute right-4 top-4 rounded-lg p-1.5 text-[var(--color-text-secondary)] transition-colors hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        {/* Header */}
        <div className="flex items-start gap-3.5 pr-6">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${style.iconBg} ${style.iconColor}`}
          >
            <NotificationIcon type={notification.type} />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="global-notification-title"
              className="text-base font-bold leading-snug text-[var(--color-text-primary)] sm:text-lg"
            >
              {notification.title}
            </h2>
            <p
              id="global-notification-desc"
              className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[var(--color-text-secondary)]"
            >
              {notification.message}
            </p>
          </div>
        </div>

        {/* Dynamic Structured Details */}
        {notification.details && notification.details.length > 0 && (
          <div className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3.5 text-xs sm:text-sm">
            <dl className="space-y-1.5">
              {notification.details.map((row, i) => (
                <div
                  key={`${row.label}-${i}`}
                  className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3"
                >
                  <dt className="shrink-0 font-medium text-[var(--color-text-secondary)]">
                    {row.label}:
                  </dt>
                  <dd className="break-words font-semibold text-[var(--color-text-primary)] sm:text-right">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        {/* Business Status Banner */}
        {notification.statusText && (
          <div
            className={`mt-3.5 rounded-xl px-3.5 py-2.5 text-xs font-medium leading-relaxed ${style.statusBg} ${style.statusText}`}
          >
            {notification.statusText}
          </div>
        )}

        {/* Next Step Guidance */}
        {notification.nextStepText && (
          <p className="mt-2.5 text-xs leading-relaxed text-[var(--color-text-secondary)]">
            {notification.nextStepText}
          </p>
        )}

        {/* Footer Actions */}
        {notification.type !== "LOADING" && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-4">
            <div className="text-xs text-[var(--color-text-secondary)]">
              {queuedCount > 0 ? `Còn ${queuedCount} thông báo tiếp theo` : ""}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              {notification.actions?.map((act, idx) =>
                act.href ? (
                  <Link key={idx} href={act.href} onClick={onDismiss}>
                    <Button
                      type="button"
                      size="sm"
                      variant={act.variant ?? "outline"}
                    >
                      {act.label}
                    </Button>
                  </Link>
                ) : (
                  <Button
                    key={idx}
                    type="button"
                    size="sm"
                    variant={act.variant ?? "outline"}
                    onClick={async () => {
                      await act.onClick?.();
                      onDismiss();
                    }}
                  >
                    {act.label}
                  </Button>
                )
              )}
              <Button
                ref={confirmBtnRef}
                type="button"
                size="sm"
                variant={notification.type === "ERROR" ? "destructive" : "default"}
                onClick={onDismiss}
              >
                {notification.confirmLabel ?? "Đã hiểu"}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function GlobalConfirmDialog({
  payload,
  onResolve,
}: {
  payload: ConfirmDialogPayload;
  onResolve: (confirmed: boolean) => void;
}) {
  const cancelBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    cancelBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onResolve(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onResolve]);

  const isDestructive = payload.variant === "destructive";

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="global-confirm-title"
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px] animate-[ntfFadeIn_150ms_ease-out]"
    >
      <div className="w-full max-w-md rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 shadow-[var(--shadow-elevated)] animate-[ntfScaleIn_180ms_ease-out] sm:p-6">
        <div className="flex items-start gap-3.5">
          <div
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              isDestructive
                ? "bg-[var(--color-danger-soft)] text-[var(--color-danger)]"
                : "bg-[var(--color-warning-soft)] text-[var(--color-warning)]"
            }`}
          >
            <AlertTriangle className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2
              id="global-confirm-title"
              className="text-base font-bold text-[var(--color-text-primary)]"
            >
              {payload.title}
            </h2>
            <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-[var(--color-text-secondary)]">
              {payload.message}
            </p>
          </div>
        </div>

        {payload.details && payload.details.length > 0 && (
          <div className="mt-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-subtle)] p-3 text-xs">
            <dl className="space-y-1">
              {payload.details.map((row, i) => (
                <div key={i} className="flex justify-between gap-3">
                  <dt className="text-[var(--color-text-secondary)]">
                    {row.label}:
                  </dt>
                  <dd className="font-semibold text-[var(--color-text-primary)]">
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        )}

        <div className="mt-5 flex justify-end gap-2 border-t border-[var(--color-border)] pt-4">
          <Button
            ref={cancelBtnRef}
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onResolve(false)}
          >
            {payload.cancelLabel ?? "Hủy bỏ"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant={isDestructive ? "destructive" : "default"}
            onClick={() => onResolve(true)}
          >
            {payload.confirmLabel ?? "Xác nhận"}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function GlobalToastStack({
  toasts,
  onDismiss,
}: {
  toasts: Array<ToastPayload & { id: string }>;
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 right-4 z-[95] flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0"
    >
      {toasts.map((t) => {
        const st = TYPE_STYLES[t.type];
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border ${st.borderAccent} bg-[var(--color-surface)] p-3 shadow-[var(--shadow-elevated)] animate-[ntfScaleIn_150ms_ease-out]`}
          >
            <span className={`mt-0.5 shrink-0 ${st.iconColor}`}>
              <NotificationIcon type={t.type} />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[var(--color-text-primary)]">
                {t.title}
              </div>
              {t.message && (
                <div className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                  {t.message}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Đóng"
              className="rounded p-0.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

