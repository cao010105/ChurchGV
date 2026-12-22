import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-md)] text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-primary)]/40 disabled:pointer-events-none disabled:opacity-50 active:translate-y-[1px] active:scale-[0.98] cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-gradient-to-b from-[#3b66f5] via-[var(--color-primary)] to-[var(--color-primary-hover)] text-[var(--color-primary-foreground)] shadow-[0_4px_14px_-2px_rgba(45,85,214,0.45),inset_0_1px_0_rgba(255,255,255,0.3)] hover:-translate-y-0.5 hover:brightness-110 hover:shadow-[0_8px_20px_-2px_rgba(45,85,214,0.55),inset_0_1px_0_rgba(255,255,255,0.35)]",
        secondary:
          "bg-[var(--color-surface-subtle)] text-[var(--color-text-primary)] shadow-2xs hover:-translate-y-0.5 hover:bg-[var(--color-border)]/70",
        outline:
          "border border-[var(--color-border)] bg-[var(--color-surface)]/90 text-[var(--color-text-primary)] shadow-[0_1px_3px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.7)] hover:-translate-y-0.5 hover:border-[var(--color-primary)]/45 hover:bg-[var(--color-surface-subtle)] hover:shadow-sm",
        ghost:
          "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-subtle)] hover:text-[var(--color-text-primary)]",
        destructive:
          "bg-gradient-to-b from-[#f87171] via-[#ef4444] to-[#dc2626] text-white shadow-[0_4px_14px_-2px_rgba(220,38,38,0.4),inset_0_1px_0_rgba(255,255,255,0.25)] hover:-translate-y-0.5 hover:brightness-105",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8.5 px-3 text-xs",
        lg: "h-11 px-6 text-sm",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => (
    <button
      ref={ref}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
);
Button.displayName = "Button";
