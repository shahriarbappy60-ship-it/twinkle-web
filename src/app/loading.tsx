export default function Loading() {
  return (
    <div
      className="max-w-[1200px] mx-auto px-4 md:px-6 pt-10 pb-16"
      aria-busy="true"
      aria-live="polite"
    >
      <div className="h-8 w-44 rounded-full bg-soft animate-pulse" />
      <div className="mt-3 h-4 w-72 max-w-full rounded-full bg-soft animate-pulse" />
      <div className="mt-8 grid grid-cols-2 md:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="space-y-3">
            <div className="aspect-[4/4.2] rounded-3xl bg-soft animate-pulse" />
            <div className="h-4 w-3/4 rounded-full bg-soft animate-pulse" />
            <div className="h-4 w-1/3 rounded-full bg-soft animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}
