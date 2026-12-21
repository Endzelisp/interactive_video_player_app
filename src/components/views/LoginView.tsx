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
    <main className="mx-auto flex max-w-md flex-col px-6 py-16 sm:py-24">
      <div className="rounded-xl border border-slate-200 bg-white p-7">
        <div className="mb-6 flex flex-col gap-1.5">
          <div className="flex items-center gap-2 text-xs font-medium text-teal-800">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Teacher sign-in (next phase)
          </div>
          <h1 className="font-display text-2xl font-semibold text-slate-950">
            Sign in
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            This route is ready to connect Supabase Auth and redirect straight to <span className="font-mono text-slate-800">/admin</span>. During this design phase, the panel remains open.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="login-email" className="text-xs font-semibold text-slate-700">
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
              className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="login-password" className="text-xs font-semibold text-slate-700">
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
              className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
          </div>

          {notice && (
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-700">
              Supabase Auth will be enabled in phase 2. For now, you can go straight to the teacher panel.
            </p>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
          >
            Sign in with Supabase Auth
          </button>

          <Link
            href="/admin"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-teal-800 transition-colors hover:bg-teal-50"
          >
            Go straight to /admin
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </form>
      </div>
    </main>
  );
}
