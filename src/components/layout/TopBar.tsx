interface TopBarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function TopBar({ currentPath, onNavigate }: TopBarProps) {
  const isCatalog = currentPath === '/';
  const isAdminList = currentPath === '/admin';
  const isVideos = currentPath === '/admin/videos';
  const isNew = currentPath === '/admin/actividades/nueva';

  const linkClass = (active: boolean) =>
    `text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
      active
        ? 'text-slate-950 underline decoration-teal-700 decoration-2 underline-offset-8'
        : 'text-slate-600 hover:text-slate-950'
    }`;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
        {/* Zona 1: Wordmark único */}
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="font-display text-xl font-semibold tracking-tight text-slate-950 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal-700"
        >
          LinguaFrame
        </button>

        {/* Zona 2: Navegación concisa en una sola línea */}
        <nav className="hidden items-center gap-6 md:flex" aria-label="Navegación principal">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className={linkClass(isCatalog)}
          >
            Catálogo
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/admin')}
            className={linkClass(isAdminList)}
          >
            Panel docente
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/admin/videos')}
            className={linkClass(isVideos)}
          >
            Videos
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/login')}
            className={linkClass(currentPath === '/login')}
          >
            Acceso
          </button>
        </nav>

        {/* Zona 3: 1 acción principal */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onNavigate(isNew ? '/admin' : '/admin/actividades/nueva')}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            {isNew ? 'Volver al panel' : 'Nueva actividad'}
          </button>
        </div>
      </div>
    </header>
  );
}
