export default function DashboardLoading() {
  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6" aria-busy="true">
      <div className="h-8 w-48 animate-pulse rounded bg-gray-200" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="h-32 animate-pulse rounded-xl border border-gray-200 bg-gray-100"
          />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-xl border border-gray-200 bg-gray-100" />
      <span className="sr-only">Loading dashboard…</span>
    </main>
  );
}
