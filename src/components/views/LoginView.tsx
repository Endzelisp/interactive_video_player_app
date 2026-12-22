'use client';

import Link from 'next/link';
import { useState } from 'react';
import { ArrowRight, Lock } from 'lucide-react';

export function LoginView() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [notice, setNotice] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(true);
  };

  return (
    <main className="mx-auto flex w-full max-w-md flex-col px-6 py-16 sm:py-24">
      <div className="rounded-xl border border-app-line/[0.08] bg-app-surface p-7">
        <div className="mb-6 flex flex-col gap-2">
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-app-accent-text">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Teacher sign-in (next phase)
          </div>
          <h1 className="font-display text-2xl font-bold tracking-[-0.03em] text-app-heading">
            Sign in
          </h1>
          <p className="text-sm leading-relaxed text-app-ink/65">
            This route is ready to connect Supabase Auth and redirect straight to{' '}
            <span className="font-mono text-app-heading">/admin</span>. During this design phase, the panel remains open.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="login-email"
              className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink/70"
            >
              Email address
            </label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="teacher@school.edu"
              className="min-h-[42px] rounded-[4px] border border-app-line/[0.14] bg-app-bg px-3 text-sm text-app-ink placeholder:text-app-ink/35 focus:border-app-accent focus:outline-none focus:ring-2 focus:ring-app-accent/20"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="login-password"
              className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink/70"
            >
              Password
            </label>
            <input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="min-h-[42px] rounded-[4px] border border-app-line/[0.14] bg-app-bg px-3 text-sm text-app-ink placeholder:text-app-ink/35 focus:border-app-accent focus:outline-none focus:ring-2 focus:ring-app-accent/20"
            />
          </div>

          {notice && (
            <p className="rounded-lg border border-app-line/[0.12] bg-app-bg px-3 py-2.5 text-xs leading-relaxed text-app-ink/70">
              Supabase Auth will be enabled in phase 2. For now, you can go straight to the teacher panel.
            </p>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center justify-center rounded-[4px] bg-app-accent px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-app-accent-ink transition-colors hover:bg-app-accent-hover"
          >
            Sign in with Supabase Auth
          </button>

          <Link
            href="/admin"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[4px] border border-app-line/[0.14] bg-app-bg px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-app-ink transition-colors hover:border-app-accent/60 hover:text-app-accent-text"
          >
            Go straight to /admin
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </form>
      </div>
    </main>
  );
}
