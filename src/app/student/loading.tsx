export default function StudentLoading() {
  return (
    <div className="min-h-screen bg-background px-4 pb-24 pt-24 text-foreground sm:px-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="h-8 w-56 animate-pulse rounded-full bg-foreground/10" />
        <div className="h-40 animate-pulse rounded-3xl border border-foreground/10 bg-foreground/5" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((item) => (
            <div key={item} className="h-32 animate-pulse rounded-2xl border border-foreground/10 bg-foreground/5" />
          ))}
        </div>
      </div>
    </div>
  );
}
