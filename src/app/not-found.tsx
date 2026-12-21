import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-24 text-center">
      <p className="mb-3 font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-[#FF5C35]">
        [ 404 — Not Found ]
      </p>
      <h1 className="font-display text-4xl font-bold tracking-[-0.03em] text-white">
        Page not found
      </h1>
      <p className="mt-3 text-sm text-[#F4F4F6]/60">
        The route you opened does not exist or may have moved.
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-[42px] items-center rounded-[4px] bg-[#FF5C35] px-6 py-2 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#141416] transition-colors hover:bg-[#ff7552]"
        >
          Back to catalog
        </Link>
      </div>
    </main>
  );
}
