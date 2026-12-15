import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
  {
    variants: {
      variant: {
        default:
          "bg-[var(--color-surface-subtle)] text-[var(--color-text-primary)] ring-1 ring-[var(--color-border)]",
        navy: "bg-[var(--color-primary-soft)] text-[var(--color-primary)]",
        success: "bg-[var(--color-success-soft)] text-[var(--color-success)]",
        warning: "bg-[var(--color-warning-soft)] text-[var(--color-warning)]",
        orange: "bg-[var(--color-orange-soft)] text-[var(--color-orange)]",
        danger: "bg-[var(--color-danger-soft)] text-[var(--color-danger)]",
        muted:
          "bg-[var(--color-surface-subtle)] text-[var(--color-text-secondary)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant, className }))} {...props} />
  );
}
