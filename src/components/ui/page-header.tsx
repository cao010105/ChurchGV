import React from "react";

interface PageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col justify-between gap-4 border-b border-[var(--color-border)]/70 pb-4 sm:flex-row sm:items-end">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-text-primary)] sm:text-[26px]">
          {title}
        </h1>
        {description && (
          <p className="mt-1 text-sm leading-relaxed text-[var(--color-text-secondary)]">
            {description}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </div>
  );
}

