import { useState } from 'react';
import { ArrowRight, Lock } from 'lucide-react';

interface LoginPageProps {
  onNavigate: (path: string) => void;
}

export function LoginPage({ onNavigate }: LoginPageProps) {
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
            Acceso docente (fase siguiente)
          </div>
          <h1 className="font-display text-2xl font-semibold text-slate-950">
            Iniciar sesión
          </h1>
          <p className="text-sm leading-relaxed text-slate-600">
            Esta ruta queda preparada para conectar Supabase Auth y redirigir a <span className="font-mono text-slate-800">/admin</span>. Durante esta fase de diseño el panel permanece abierto.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="login-email" className="text-xs font-semibold text-slate-700">
              Correo electrónico
            </label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="docente@escuela.edu"
              className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="login-password" className="text-xs font-semibold text-slate-700">
              Contraseña
            </label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
            />
          </div>

          {notice && (
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs leading-relaxed text-slate-700">
              La autenticación con Supabase Auth se activará en la fase 2. Por ahora puedes entrar directamente al panel docente.
            </p>
          )}

          <button
            type="submit"
            className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
          >
            Entrar con Supabase Auth
          </button>

          <button
            type="button"
            onClick={() => onNavigate('/admin')}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-teal-800 transition-colors hover:bg-teal-50"
          >
            Ir directamente a /admin
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </form>
      </div>
    </main>
  );
}
