export default function DeveloperLoading() {
  return (
    <div className="min-h-screen bg-background px-6 py-28">
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="h-10 w-72 animate-pulse rounded-xl bg-foreground/10" />
        <div className="h-4 w-full max-w-xl animate-pulse rounded bg-foreground/5" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="h-28 animate-pulse rounded-2xl bg-foreground/5" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-2xl bg-foreground/5" />
      </div>
    </div>
  );
}
