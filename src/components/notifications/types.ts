export type NotificationType =
  | "SUCCESS"
  | "ERROR"
  | "WARNING"
  | "INFO"
  | "LOADING";

export interface NotificationDetailRow {
  label: string;
  value: string;
}

export interface NotificationAction {
  label: string;
  variant?: "default" | "outline" | "destructive";
  onClick?: () => void | Promise<void>;
  href?: string;
}

export interface NotificationPayload {
  id?: string;
  type: NotificationType;
  title: string;
  message: string;
  details?: NotificationDetailRow[];
  statusText?: string;
  nextStepText?: string;
  confirmLabel?: string;
  actions?: NotificationAction[];
  /**
   * When true, user must explicitly click a button (ESC & backdrop click won't close).
   * Defaults to true for ERROR, WARNING, LOADING, and any dialog with custom actions.
   */
  requireAcknowledge?: boolean;
  /** Optional auto-close in ms (ONLY applied to SUCCESS/INFO without actions). */
  autoCloseMs?: number;
}

export interface QueuedNotification extends NotificationPayload {
  id: string;
  createdAt: number;
}

export interface ConfirmDialogPayload {
  title: string;
  message: string;
  details?: NotificationDetailRow[];
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "destructive";
}

export interface ToastPayload {
  id?: string;
  type: Exclude<NotificationType, "LOADING">;
  title: string;
  message?: string;
  durationMs?: number;
}

