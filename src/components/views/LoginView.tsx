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
      <div className="rounded-xl border border-white/[0.08] bg-[#1E1E22] p-7">
        <div className="mb-6 flex flex-col gap-2">
          <div className="flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-[0.15em] text-[#FF5C35]">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Teacher sign-in (next phase)
          </div>
          <h1 className="font-display text-2xl font-bold tracking-[-0.03em] text-white">
            Sign in
          </h1>
          <p className="text-sm leading-relaxed text-[#F4F4F6]/65">
            This route is ready to connect Supabase Auth and redirect straight to{' '}
            <span className="font-mono text-white">/admin</span>. During this design phase, the panel remains open.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="login-email"
              className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#F4F4F6]/70"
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
              className="min-h-[42px] rounded-[4px] border border-white/[0.12] bg-[#141416] px-3 text-sm text-[#F4F4F6] placeholder:text-[#F4F4F6]/30 focus:border-[#FF5C35] focus:outline-none focus:ring-2 focus:ring-[#FF5C35]/20"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="login-password"
              className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#F4F4F6]/70"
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
              className="min-h-[42px] rounded-[4px] border border-white/[0.12] bg-[#141416] px-3 text-sm text-[#F4F4F6] placeholder:text-[#F4F4F6]/30 focus:border-[#FF5C35] focus:outline-none focus:ring-2 focus:ring-[#FF5C35]/20"
            />
          </div>

          {notice && (
            <p className="rounded-lg border border-white/[0.1] bg-[#141416] px-3 py-2.5 text-xs leading-relaxed text-[#F4F4F6]/70">
              Supabase Auth will be enabled in phase 2. For now, you can go straight to the teacher panel.
            </p>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center justify-center rounded-[4px] bg-[#FF5C35] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] text-[#141416] transition-colors hover:bg-[#ff7552]"
          >
            Sign in with Supabase Auth
          </button>

          <Link
            href="/admin"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[4px] border border-white/[0.12] bg-[#141416] px-4 py-2.5 font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#F4F4F6] transition-colors hover:border-[#FF5C35]/50 hover:text-[#FF5C35]"
          >
            Go straight to /admin
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </form>
      </div>
    </main>
  );
}
