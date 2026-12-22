'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LanaLogo } from '@/components/layout/LanaLogo';
import { ThemeSwitcher } from '@/components/layout/ThemeSwitcher';
import {
  applyDevTheme,
  DEFAULT_DEV_THEME_ID,
  DEV_THEME_STORAGE_KEY,
  DEV_THEMES,
} from '@/config/themes';

export function TopBar() {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith('/admin') ?? false;

  useEffect(() => {
    let savedId = DEFAULT_DEV_THEME_ID;
    try {
      const stored = window.localStorage.getItem(DEV_THEME_STORAGE_KEY);
      if (stored && DEV_THEMES.some((t) => t.id === stored)) {
        savedId = stored;
      }
    } catch {
      // Ignore storage errors inside restricted iframes
    }
    applyDevTheme(savedId);
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-app-line/[0.08] bg-app-bg/85 backdrop-blur-md">
      <div className="mx-auto flex h-20 max-w-[1400px] items-center justify-between gap-4 px-6 lg:px-16">
        <Link
          href="/"
          aria-label="Lana English"
          className="inline-flex items-center whitespace-nowrap shrink-0 rounded-[4px] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-app-accent"
        >
          <LanaLogo />
        </Link>

        <div className="flex items-center gap-3 shrink-0">
          {isAdminRoute ? (
            <ThemeSwitcher />
          ) : (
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
