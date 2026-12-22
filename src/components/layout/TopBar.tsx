'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ThemeSwitcher } from '@/components/layout/ThemeSwitcher';

export function TopBar() {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith('/admin') ?? false;

  return (
    <header className="sticky top-0 z-30 border-b border-app-line/[0.08] bg-app-bg/85 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-[1400px] items-center justify-between gap-4 px-6 lg:px-16">
        <Link
          href="/"
          className="font-display text-2xl font-bold tracking-[-0.03em] text-app-heading whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-app-accent"
        >
          Lana<span className="text-app-accent">.</span>English
        </Link>

        <div className="flex items-center gap-3 shrink-0">
          <ThemeSwitcher />
          {!isAdminRoute && (
            <Link
              href="/admin"
              className="inline-flex h-[42px] items-center justify-center rounded-[4px] bg-app-accent px-6 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-app-accent-ink transition-all hover:-translate-y-px hover:bg-app-accent-hover whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-app-accent"
            >
              Teacher Area
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
