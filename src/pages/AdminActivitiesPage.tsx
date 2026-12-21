import { useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Film,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { SeedPayload } from '../data/seed';
import {
  getActivityCheckpointCount,
  getActivityQuestionCount,
} from '../data/store';
import { formatTimestamp } from '../utils/media';

interface AdminActivitiesPageProps {
  db: SeedPayload;
  onNavigate: (path: string) => void;
  onTogglePublished: (activityId: string) => void;
  onDeleteActivity: (activityId: string) => void;
  onResetDemoData: () => void;
}

export function AdminActivitiesPage({
  db,
  onNavigate,
  onTogglePublished,
  onDeleteActivity,
  onResetDemoData,
}: AdminActivitiesPageProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'all' | 'published' | 'draft'>('all');

  const filtered = db.activities.filter((a) => {
    if (filter === 'published') return a.is_published;
    if (filter === 'draft') return !a.is_published;
    return true;
  });

  const publishedCount = db.activities.filter((a) => a.is_published).length;

  const handleCopyLink = async (activityId: string, slug: string) => {
    const shareUrl = `${window.location.origin}/actividad/${slug}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      // Fallback silencioso si el navegador bloquea clipboard en iframe
    }
    setCopiedId(activityId);
    window.setTimeout(() => {
      setCopiedId((curr) => (curr === activityId ? null : curr));
    }, 2000);
  };

  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      {/* Cabecera */}
      <header className="mb-8 flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-teal-800">
            Panel docente · Acceso abierto en fase de diseño
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight text-slate-950">
            Actividades interactivas
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            {db.activities.length} actividad{db.activities.length === 1 ? '' : 'es'} ·{' '}
            {publishedCount} publicada{publishedCount === 1 ? '' : 's'} ·{' '}
            {db.videos.length} video{db.videos.length === 1 ? '' : 's'} en catálogo
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('/admin/videos')}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Film className="h-4 w-4 text-slate-600" aria-hidden="true" />
            Catálogo de videos
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/admin/actividades/nueva')}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nueva actividad
          </button>
        </div>
      </header>

      {/* Barra de filtro */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div
          className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1"
          role="tablist"
          aria-label="Filtrar actividades"
        >
          {[
            { id: 'all', label: 'Todas' },
            { id: 'published', label: 'Publicadas' },
            { id: 'draft', label: 'Borradores' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id as 'all' | 'published' | 'draft')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-white text-slate-950 shadow-sm'
                  : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onResetDemoData}
          className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Restaurar datos de ejemplo
        </button>
      </div>

      {/* Tabla limpia sin pills */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-600">
            No hay actividades en esta vista.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3.5">Actividad y ruta pública</th>
                  <th className="px-5 py-3.5">Video base (ImageKit)</th>
                  <th className="px-5 py-3.5">Pausas</th>
                  <th className="px-5 py-3.5">Estado</th>
                  <th className="px-5 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((activity) => {
                  const video = db.videos.find((v) => v.id === activity.video_id);
                  const cpCount = getActivityCheckpointCount(db, activity.id);
                  const qCount = getActivityQuestionCount(db, activity.id);
                  const isCopied = copiedId === activity.id;
                  const confirming = confirmDeleteId === activity.id;

                  return (
                    <tr key={activity.id} className="align-middle hover:bg-slate-50/70">
                      <td className="px-5 py-4">
                        <p className="font-semibold text-slate-950">{activity.title}</p>
                        <p className="mt-0.5 font-mono text-xs text-slate-500">
                          /actividad/{activity.slug}
                        </p>
                      </td>

                      <td className="px-5 py-4">
                        <p className="font-medium text-slate-800">
                          {video ? video.title : 'Video eliminado'}
                        </p>
                        {video && (
                          <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-500">
                            {formatTimestamp(video.duration_seconds)}
                          </p>
                        )}
                      </td>

                      <td className="px-5 py-4 font-mono text-xs tabular-nums text-slate-700">
                        {cpCount} · {qCount} preg.
                      </td>

                      <td className="px-5 py-4">
                        <button
                          type="button"
                          onClick={() => onTogglePublished(activity.id)}
                          className={`text-xs font-semibold underline decoration-dotted underline-offset-4 transition-colors whitespace-nowrap ${
                            activity.is_published
                              ? 'text-emerald-800 hover:text-emerald-950'
                              : 'text-slate-600 hover:text-slate-950'
                          }`}
                        >
                          {activity.is_published ? 'Publicada' : 'Borrador'}
                        </button>
                      </td>

                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleCopyLink(activity.id, activity.slug)}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                          >
                            {isCopied ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                                Copiado
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                Copiar enlace
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onNavigate(`/actividad/${activity.slug}`)}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                            title="Abrir vista pública"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            Abrir
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              onNavigate(`/admin/actividades/${activity.id}/editar`)
                            }
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Editar
                          </button>

                          {confirming ? (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteActivity(activity.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="inline-flex min-h-[34px] items-center rounded-md bg-red-700 px-2.5 text-xs font-semibold text-white hover:bg-red-800 whitespace-nowrap shrink-0"
                              >
                                Eliminar
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="inline-flex min-h-[34px] items-center rounded-md px-2 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
                              >
                                No
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(activity.id)}
                              className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 transition-colors hover:border-red-300 hover:text-red-700"
                              aria-label={`Eliminar ${activity.title}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
