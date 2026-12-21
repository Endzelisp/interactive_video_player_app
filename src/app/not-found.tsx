import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-24 text-center">
      <h1 className="font-display text-4xl font-semibold text-slate-950">
        Page not found
      </h1>
      <p className="mt-3 text-sm text-slate-600">
        The route you opened does not exist or may have moved.
      </p>
      <div className="mt-8 flex justify-center gap-3">
        <Link
          href="/"
          className="inline-flex min-h-[40px] items-center rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
        >
          Back to catalog
        </Link>
      </div>
    </main>
  );
}
