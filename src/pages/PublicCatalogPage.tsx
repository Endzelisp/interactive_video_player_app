import { ArrowRight, Play } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { SeedPayload } from '../data/seed';
import {
  getActivityCheckpointCount,
  getActivityQuestionCount,
} from '../data/store';
import { formatTimestamp } from '../utils/media';

interface PublicCatalogPageProps {
  db: SeedPayload;
  onNavigate: (path: string) => void;
}

export function PublicCatalogPage({ db, onNavigate }: PublicCatalogPageProps) {
  const [selectedLanguage, setSelectedLanguage] = useState<string>('Todos');

  const publishedBundles = useMemo(() => {
    return db.activities
      .filter((a) => a.is_published)
      .map((activity) => {
        const video = db.videos.find((v) => v.id === activity.video_id);
        return video
          ? {
              activity,
              video,
              checkpointCount: getActivityCheckpointCount(db, activity.id),
              questionCount: getActivityQuestionCount(db, activity.id),
            }
          : null;
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [db]);

  const languages = useMemo(() => {
    const set = new Set<string>();
    publishedBundles.forEach(({ activity, video }) => {
      const lang = activity.language || video.language;
      if (lang) set.add(lang);
    });
    return ['Todos', ...Array.from(set)];
  }, [publishedBundles]);

  const visibleBundles =
    selectedLanguage === 'Todos'
      ? publishedBundles
      : publishedBundles.filter(
          (b) => (b.activity.language || b.video.language) === selectedLanguage,
        );

  const featured = publishedBundles[0];

  return (
    <main className="mx-auto max-w-6xl px-6 py-12 sm:py-16">
      {/* Hero editorial 2 columnas */}
      <section className="grid grid-cols-1 items-stretch gap-10 border-b border-slate-200 pb-14 lg:grid-cols-12">
        <div className="flex flex-col justify-center gap-6 lg:col-span-6">
          <p className="text-xs font-medium text-teal-800">
            Video interactivo para enseñanza de idiomas
          </p>
          <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight text-slate-950 sm:text-5xl">
            Escucha real, pausas exactas y práctica autónoma.
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-slate-600">
            Abre cualquiera de las actividades publicadas para practicar comprensión auditiva con preguntas integradas directamente sobre el video, o gestiona tu biblioteca reutilizable desde el panel docente.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-1">
            {featured && (
              <button
                type="button"
                onClick={() => onNavigate(`/actividad/${featured.activity.slug}`)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
              >
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                Probar actividad destacada
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('/admin')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Ir al panel docente
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          {featured ? (
            <button
              type="button"
              onClick={() => onNavigate(`/actividad/${featured.activity.slug}`)}
              className="group relative block h-full min-h-[280px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-900 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              {featured.video.thumbnail_url ? (
                <img
                  src={featured.video.thumbnail_url}
                  alt={featured.activity.title}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="h-full w-full bg-gradient-to-br from-slate-800 to-teal-950" />
              )}
              <div
                className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-transparent"
                aria-hidden="true"
              />
              <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1.5 p-6 text-white">
                <p className="text-xs text-white/80">
                  {[
                    featured.activity.language || featured.video.language,
                    featured.activity.level || featured.video.level,
                    formatTimestamp(featured.video.duration_seconds),
                    `${featured.checkpointCount} pausas`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <h2 className="font-display text-2xl font-semibold leading-snug">
                  {featured.activity.title}
                </h2>
              </div>
            </button>
          ) : (
            <div className="flex h-full min-h-[280px] items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              Aún no hay actividades publicadas. Crea una desde el panel docente.
            </div>
          )}
        </div>
      </section>

      {/* Catálogo público de actividades */}
      <section className="pt-12">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-semibold text-slate-950 sm:text-3xl">
              Actividades disponibles
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Cada enlace público abre directamente el reproductor interactivo sin requerir registro.
            </p>
          </div>

          {languages.length > 2 && (
            <div
              className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1"
              role="tablist"
              aria-label="Filtrar por idioma"
            >
              {languages.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  role="tab"
                  aria-selected={selectedLanguage === lang}
                  onClick={() => setSelectedLanguage(lang)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    selectedLanguage === lang
                      ? 'bg-white text-slate-950 shadow-sm'
                      : 'text-slate-600 hover:text-slate-950'
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          )}
        </div>

        {visibleBundles.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
            <p className="text-sm text-slate-600">
              No hay actividades publicadas para este idioma.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {visibleBundles.map(({ activity, video, checkpointCount, questionCount }) => (
              <article
                key={activity.id}
                className="group flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-colors hover:border-slate-300"
              >
                <button
                  type="button"
                  onClick={() => onNavigate(`/actividad/${activity.slug}`)}
                  className="relative aspect-[4/3] w-full overflow-hidden bg-slate-900 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
                >
                  {video.thumbnail_url ? (
                    <img
                      src={video.thumbnail_url}
                      alt={activity.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-800 to-teal-950 p-4 text-center text-sm font-medium text-white">
                      {video.title}
                    </div>
                  )}
                </button>

                <div className="flex flex-1 flex-col gap-3 p-5">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    <span>{activity.language || video.language || 'Idioma general'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{activity.level || video.level || 'Todos los niveles'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatTimestamp(video.duration_seconds)}
                    </span>
                  </div>

                  <h3 className="text-lg font-semibold leading-snug text-slate-950">
                    {activity.title}
                  </h3>

                  {activity.description && (
                    <p className="line-clamp-2 text-sm leading-relaxed text-slate-600">
                      {activity.description}
                    </p>
                  )}

                  <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                    <span className="text-xs tabular-nums text-slate-500">
                      {checkpointCount} pausa{checkpointCount === 1 ? '' : 's'} · {questionCount}{' '}
                      pregunta{questionCount === 1 ? '' : 's'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onNavigate(`/actividad/${activity.slug}`)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-semibold text-teal-800 transition-colors hover:text-teal-950 whitespace-nowrap shrink-0"
                    >
                      Practicar
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
