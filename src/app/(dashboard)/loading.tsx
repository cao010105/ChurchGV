export default function DashboardLoading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-7 w-64 rounded-lg bg-[var(--color-border)]/70" />
        <div className="h-4 w-96 max-w-full rounded-md bg-[var(--color-border)]/50" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="h-28 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
          >
            <div className="h-3 w-24 rounded bg-[var(--color-border)]/70" />
            <div className="mt-3 h-7 w-16 rounded bg-[var(--color-border)]" />
          </div>
        ))}
      </div>
      <div className="h-64 rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-surface)]" />
    </div>
  );
}

