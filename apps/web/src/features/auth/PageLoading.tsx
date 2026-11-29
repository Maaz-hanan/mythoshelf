export function PageLoading({ label = "Loading…" }: { label?: string }) {
  return (
    <p role="status" className="py-16 text-center text-ink-muted">
      {label}
    </p>
  );
}
