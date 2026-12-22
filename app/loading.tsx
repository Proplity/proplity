export default function Loading() {
  return (
    <main className="flex min-h-[50vh] items-center justify-center p-6" aria-busy="true">
      <div role="status" className="flex items-center gap-3 text-sm text-gray-600">
        <span className="h-5 w-5 animate-spin rounded-full border-2 border-blue-600 border-t-transparent" />
        Loading page…
      </div>
    </main>
  );
}
