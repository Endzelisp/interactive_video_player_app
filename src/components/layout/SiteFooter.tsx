import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-white/[0.08] bg-[#141416]/95">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs lg:px-16">
        <span className="font-display font-semibold tracking-[-0.02em] text-[#F4F4F6]">
          Lana English
        </span>
        <nav className="flex flex-wrap items-center gap-8" aria-label="Footer navigation">
          <Link
            href="/"
            className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#F4F4F6]/50 transition-colors hover:text-[#F4F4F6]"
          >
            Catalog
          </Link>
          <Link
            href="/admin/videos"
            className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#F4F4F6]/50 transition-colors hover:text-[#F4F4F6]"
          >
            Videos
          </Link>
        </nav>
      </div>
    </footer>
  );
}
