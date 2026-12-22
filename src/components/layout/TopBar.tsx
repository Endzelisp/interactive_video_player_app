'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function TopBar() {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith('/admin') ?? false;

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#141416]/85 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-[1400px] items-center justify-between gap-8 px-6 lg:px-16">
        <Link
          href="/"
          className="font-display text-2xl font-bold tracking-[-0.03em] text-[#F4F4F6] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#FF5C35]"
        >
          Lana<span className="text-[#FF5C35]">.</span>English
        </Link>

        {!isAdminRoute && (
          <div className="flex items-center shrink-0">
            <Link
              href="/admin"
              className="inline-flex items-center justify-center rounded-[4px] bg-[#FF5C35] px-6 py-3 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#141416] transition-all hover:-translate-y-px hover:bg-[#ff7552] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FF5C35]"
            >
              Teacher Area
            </Link>
          </div>
        )}
      </div>
    </header>
  );
}
