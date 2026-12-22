import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-24 text-center">
      <p className="mb-3 font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-app-accent-text">
        [ 404 — Not Found ]
      </p>
      <h1 className="font-display text-4xl font-bold tracking-[-0.03em] text-app-heading">
        Page not found
      </h1>
      <p className="mt-3 text-sm text-app-ink/60">
        The route you opened does not exist or may have moved.
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-[42px] items-center rounded-[4px] bg-app-accent px-6 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-app-accent-ink transition-colors hover:bg-app-accent-hover"
        >
          Back to catalog
        </Link>
      </div>
    </main>
  );
}
