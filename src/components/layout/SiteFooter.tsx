import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-slate-500">
        <span className="font-medium text-slate-700">Lana English</span>
        <nav className="flex flex-wrap items-center gap-5" aria-label="Footer navigation">
          <Link href="/" className="hover:text-slate-900">
            Catalog
          </Link>
          <Link href="/admin" className="hover:text-slate-900">
            Teacher Panel
          </Link>
          <Link href="/admin/videos" className="hover:text-slate-900">
            Videos
          </Link>
        </nav>
      </div>
    </footer>
  );
}
