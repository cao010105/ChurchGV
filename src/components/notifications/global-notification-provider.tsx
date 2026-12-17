"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  GlobalConfirmDialog,
  GlobalNotificationDialog,
  GlobalToastStack,
} from "./global-notification-dialog";
import {
  clearNotificationQueue,
  createNotificationId,
  dismissActiveNotification,
  enqueueNotification,
  INITIAL_QUEUE_STATE,
  type NotificationQueueState,
} from "./notification-queue";
import type {
  ConfirmDialogPayload,
  NotificationPayload,
  ToastPayload,
} from "./types";

interface GlobalNotificationContextValue {
  notify: (payload: NotificationPayload) => void;
  notifySuccess: (
    payload: Omit<NotificationPayload, "type">
  ) => void;
  notifyError: (
    payload: Omit<NotificationPayload, "type">
  ) => void;
  notifyWarning: (
    payload: Omit<NotificationPayload, "type">
  ) => void;
  notifyInfo: (
    payload: Omit<NotificationPayload, "type">
  ) => void;
  showLoading: (title: string, message?: string) => void;
  dismiss: () => void;
  clearAll: () => void;
  confirm: (payload: ConfirmDialogPayload) => Promise<boolean>;
  toast: (payload: ToastPayload) => void;
}

const GlobalNotificationContext =
  createContext<GlobalNotificationContextValue | null>(null);

export function GlobalNotificationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [queue, setQueue] = useState<NotificationQueueState>(INITIAL_QUEUE_STATE);
  const [confirmState, setConfirmState] = useState<ConfirmDialogPayload | null>(
    null
  );
  const confirmResolverRef = useRef<((value: boolean) => void) | null>(null);
  const [toasts, setToasts] = useState<Array<ToastPayload & { id: string }>>(
    []
  );

  const notify = useCallback((payload: NotificationPayload) => {
    setQueue((prev) => enqueueNotification(prev, payload));
  }, []);

  const notifySuccess = useCallback(
    (payload: Omit<NotificationPayload, "type">) => {
      notify({ ...payload, type: "SUCCESS" });
    },
    [notify]
  );

  const notifyError = useCallback(
    (payload: Omit<NotificationPayload, "type">) => {
      notify({
        requireAcknowledge: true,
        ...payload,
        type: "ERROR",
      });
    },
    [notify]
  );

  const notifyWarning = useCallback(
    (payload: Omit<NotificationPayload, "type">) => {
      notify({
        requireAcknowledge: true,
        ...payload,
        type: "WARNING",
      });
    },
    [notify]
  );

  const notifyInfo = useCallback(
    (payload: Omit<NotificationPayload, "type">) => {
      notify({ ...payload, type: "INFO" });
    },
    [notify]
  );

  const showLoading = useCallback(
    (title: string, message = "Hệ thống đang xử lý, vui lòng chờ trong giây lát...") => {
      notify({
        type: "LOADING",
        title,
        message,
        requireAcknowledge: true,
      });
    },
    [notify]
  );

  const dismiss = useCallback(() => {
    setQueue((prev) => dismissActiveNotification(prev));
  }, []);

  const clearAll = useCallback(() => {
    setQueue(clearNotificationQueue());
  }, []);

  const confirm = useCallback(
    (payload: ConfirmDialogPayload): Promise<boolean> => {
      return new Promise<boolean>((resolve) => {
        confirmResolverRef.current = resolve;
        setConfirmState(payload);
      });
    },
    []
  );

  const handleConfirmResolve = useCallback((confirmed: boolean) => {
    const resolver = confirmResolverRef.current;
    confirmResolverRef.current = null;
    setConfirmState(null);
    resolver?.(confirmed);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (payload: ToastPayload) => {
      const id = payload.id ?? createNotificationId();
      setToasts((prev) => [...prev.slice(-2), { ...payload, id }]);
      const duration = payload.durationMs ?? 3500;
      if (duration > 0) {
        setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, duration);
      }
    },
    []
  );

  const value = useMemo<GlobalNotificationContextValue>(
    () => ({
      notify,
      notifySuccess,
      notifyError,
      notifyWarning,
      notifyInfo,
      showLoading,
      dismiss,
      clearAll,
      confirm,
      toast,
    }),
    [
      notify,
      notifySuccess,
      notifyError,
      notifyWarning,
      notifyInfo,
      showLoading,
      dismiss,
      clearAll,
      confirm,
      toast,
    ]
  );

  return (
    <GlobalNotificationContext.Provider value={value}>
      {children}
      {queue.active && (
        <GlobalNotificationDialog
          notification={queue.active}
          queuedCount={queue.pending.length}
          onDismiss={dismiss}
        />
      )}
      {confirmState && (
        <GlobalConfirmDialog
          payload={confirmState}
          onResolve={handleConfirmResolve}
        />
      )}
      <GlobalToastStack toasts={toasts} onDismiss={dismissToast} />
    </GlobalNotificationContext.Provider>
  );
}

export function useGlobalNotification(): GlobalNotificationContextValue {
  const ctx = useContext(GlobalNotificationContext);
  if (!ctx) {
    throw new Error(
      "useGlobalNotification must be used within GlobalNotificationProvider."
    );
  }
  return ctx;
}

