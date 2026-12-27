export default function DashboardLoading() {
  return (
    <div
      role="status"
      aria-label="Loading workspace content"
      className="space-y-6"
    >
      <div className="space-y-2 border-b border-[var(--border-hairline)] pb-5">
        <div className="h-3 w-28 rounded bg-[var(--bg-muted)]" />
        <div className="h-8 w-56 rounded bg-[var(--bg-muted)]" />
        <div className="h-4 w-72 rounded bg-[var(--bg-muted)]" />
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-24 rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
          >
            <div className="h-3 w-20 rounded bg-[var(--bg-muted)]" />
            <div className="mt-3 h-7 w-16 rounded bg-[var(--bg-muted)]" />
          </div>
        ))}
      </div>

      <div className="h-72 rounded-[var(--radius-md)] border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
        <div className="h-5 w-40 rounded bg-[var(--bg-muted)]" />
        <div className="mt-4 space-y-3">
          <div className="h-10 w-full rounded bg-[var(--bg-subtle)]" />
          <div className="h-10 w-full rounded bg-[var(--bg-subtle)]" />
          <div className="h-10 w-full rounded bg-[var(--bg-subtle)]" />
        </div>
      </div>
    </div>
  );
}
