'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function TopBar() {
  const pathname = usePathname() || '/';

  const isCatalog = pathname === '/';
  const isAdminList = pathname === '/admin';
  const isVideos = pathname === '/admin/videos';
  const isNew = pathname === '/admin/activities/new';

  const linkClass = (active: boolean) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
      active
        ? 'text-slate-950 underline decoration-teal-700 decoration-2 underline-offset-8'
        : 'text-slate-600 hover:text-slate-950'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
        {/* Zone 1: Single-element wordmark */}
        <Link
          href="/"
          className="font-display text-xl font-semibold tracking-tight text-slate-950 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700"
        >
          LinguaFrame
        </Link>

        {/* Zone 2: Concise single-line navigation */}
        <nav className="hidden items-center gap-6 md:flex" aria-label="Main navigation">
          <Link href="/" className={linkClass(isCatalog)}>
            Catalog
          </Link>
          <Link href="/admin" className={linkClass(isAdminList)}>
            Teacher Panel
          </Link>
          <Link href="/admin/videos" className={linkClass(isVideos)}>
            Videos
          </Link>
          <Link href="/login" className={linkClass(pathname === '/login')}>
            Sign in
          </Link>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <Link
            href={isNew ? '/admin' : '/admin/activities/new'}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            {isNew ? 'Back to panel' : 'New activity'}
          </Link>
        </div>
      </div>
    </header>
  );
}
