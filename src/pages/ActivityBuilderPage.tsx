import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  Plus,
  Trash2,
} from 'lucide-react';
import type { SeedPayload } from '../data/seed';
import { buildActivityBundle, type UpsertActivityPayload } from '../data/store';
import {
  QUESTION_TYPE_LABELS,
  TRUE_FALSE_OPTIONS,
  type ActivityRow,
  type CheckpointQuestionRow,
  type CheckpointWithQuestions,
  type QuestionOption,
  type QuestionType,
} from '../types/database';
import { formatTimestamp, generateId, slugify } from '../utils/media';
import { InteractiveVideoPlayer } from '../components/player/InteractiveVideoPlayer';

interface DraftQuestion extends Omit<CheckpointQuestionRow, 'checkpoint_id'> {}

interface DraftCheckpoint {
  id: string;
  timestamp_seconds: number;
  questions: DraftQuestion[];
}

interface ActivityBuilderPageProps {
  activityId?: string;
  preselectedVideoId?: string;
  db: SeedPayload;
  onNavigate: (path: string) => void;
  onSaveActivity: (payload: UpsertActivityPayload) => ActivityRow;
}

function createEmptyQuestion(type: QuestionType = 'single_choice'): DraftQuestion {
  if (type === 'true_false') {
    return {
      id: generateId('q'),
      question_type: 'true_false',
      prompt: '',
      options_json: TRUE_FALSE_OPTIONS.map((o) => ({ ...o })),
      correct_answer_json: { optionId: 'true' },
      explanation: '',
    };
  }
  const optA: QuestionOption = { id: generateId('opt'), label: 'Opción 1' };
  const optB: QuestionOption = { id: generateId('opt'), label: 'Opción 2' };
  return {
    id: generateId('q'),
    question_type: type,
    prompt: '',
    options_json: [optA, optB],
    correct_answer_json:
      type === 'multiple_choice' ? { optionIds: [optA.id] } : { optionId: optA.id },
    explanation: '',
  };
}

export function ActivityBuilderPage({
  activityId,
  preselectedVideoId,
  db,
  onNavigate,
  onSaveActivity,
}: ActivityBuilderPageProps) {
  const existingBundle = useMemo(() => {
    if (!activityId) return null;
    const found = db.activities.find((a) => a.id === activityId);
    if (!found) return null;
    return buildActivityBundle(db, found);
  }, [activityId, db]);

  const initialVideoId =
    existingBundle?.video.id ||
    (preselectedVideoId && db.videos.some((v) => v.id === preselectedVideoId)
      ? preselectedVideoId
      : db.videos[0]?.id || '');

  const [title, setTitle] = useState(existingBundle?.activity.title || '');
  const [slug, setSlug] = useState(existingBundle?.activity.slug || '');
  const [slugTouched, setSlugTouched] = useState(Boolean(existingBundle));
  const [description, setDescription] = useState(
    existingBundle?.activity.description || '',
  );
  const [language, setLanguage] = useState(
    existingBundle?.activity.language ||
      db.videos.find((v) => v.id === initialVideoId)?.language ||
      'Español',
  );
  const [level, setLevel] = useState(
    existingBundle?.activity.level ||
      db.videos.find((v) => v.id === initialVideoId)?.level ||
      'B1',
  );
  const [videoId, setVideoId] = useState(initialVideoId);
  const [isPublished, setIsPublished] = useState(
    existingBundle ? existingBundle.activity.is_published : true,
  );

  const [checkpoints, setCheckpoints] = useState<DraftCheckpoint[]>(() => {
    if (existingBundle) {
      return existingBundle.checkpoints.map((cp) => ({
        id: cp.id,
        timestamp_seconds: cp.timestamp_seconds,
        questions: cp.questions.map((q) => ({
          id: q.id,
          question_type: q.question_type,
          prompt: q.prompt,
          options_json: q.options_json.map((o) => ({ ...o })),
          correct_answer_json:
            'optionIds' in q.correct_answer_json
              ? { optionIds: [...q.correct_answer_json.optionIds] }
              : { optionId: q.correct_answer_json.optionId },
          explanation: q.explanation || '',
        })),
      }));
    }
    return [];
  });

  const [selectedCheckpointId, setSelectedCheckpointId] = useState<string | null>(
    existingBundle?.checkpoints[0]?.id || null,
  );
  const [selectedQuestionIdx, setSelectedQuestionIdx] = useState(0);
  const [currentPlayhead, setCurrentPlayhead] = useState(0);
  const [seekRequest, setSeekRequest] = useState<{
    id: number;
    seconds: number;
    openOverlay?: boolean;
  } | null>(null);

  const [error, setError] = useState<string | null>(null);
  const [savedSlug, setSavedSlug] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const selectedVideo = db.videos.find((v) => v.id === videoId) || null;

  useEffect(() => {
    if (!slugTouched && !existingBundle) {
      setSlug(slugify(title));
    }
  }, [title, slugTouched, existingBundle]);

  const selectedCheckpoint =
    checkpoints.find((cp) => cp.id === selectedCheckpointId) || null;
  const activeQuestion =
    selectedCheckpoint?.questions[selectedQuestionIdx] ||
    selectedCheckpoint?.questions[0] ||
    null;

  const previewCheckpoints: CheckpointWithQuestions[] = useMemo(
    () =>
      [...checkpoints]
        .sort((a, b) => a.timestamp_seconds - b.timestamp_seconds)
        .map((cp, idx) => ({
          id: cp.id,
          activity_id: activityId || 'draft',
          timestamp_seconds: cp.timestamp_seconds,
          order_index: idx,
          questions: cp.questions.map((q) => ({
            ...q,
            checkpoint_id: cp.id,
          })),
        })),
    [activityId, checkpoints],
  );

  const handleAddCheckpointAtCurrent = () => {
    setError(null);
    const rounded = Math.round(currentPlayhead);
    const existing = checkpoints.find(
      (cp) => Math.abs(cp.timestamp_seconds - rounded) < 0.5,
    );
    if (existing) {
      setSelectedCheckpointId(existing.id);
      setSelectedQuestionIdx(0);
      setError(
        `Ya existe una pausa en ${formatTimestamp(existing.timestamp_seconds)}. Puedes añadir otra pregunta dentro de ella.`,
      );
      return;
    }

    const newCp: DraftCheckpoint = {
      id: generateId('cp'),
      timestamp_seconds: rounded,
      questions: [createEmptyQuestion('single_choice')],
    };

    setCheckpoints((prev) =>
      [...prev, newCp].sort((a, b) => a.timestamp_seconds - b.timestamp_seconds),
    );
    setSelectedCheckpointId(newCp.id);
    setSelectedQuestionIdx(0);
  };

  const handleDeleteCheckpoint = (cpId: string) => {
    const remaining = checkpoints.filter((cp) => cp.id !== cpId);
    setCheckpoints(remaining);
    if (selectedCheckpointId === cpId) {
      setSelectedCheckpointId(remaining[0]?.id || null);
      setSelectedQuestionIdx(0);
    }
  };

  const handleTimestampChange = (cpId: string, rawSeconds: string) => {
    const maxSec = selectedVideo?.duration_seconds || 3600;
    const value = Math.max(0, Math.min(maxSec, Number.parseFloat(rawSeconds) || 0));
    setCheckpoints((prev) =>
      prev
        .map((cp) => (cp.id === cpId ? { ...cp, timestamp_seconds: value } : cp))
        .sort((a, b) => a.timestamp_seconds - b.timestamp_seconds),
    );
  };

  const updateActiveQuestion = (updater: (q: DraftQuestion) => DraftQuestion) => {
    if (!selectedCheckpoint || !activeQuestion) return;
    setCheckpoints((prev) =>
      prev.map((cp) =>
        cp.id === selectedCheckpoint.id
          ? {
              ...cp,
              questions: cp.questions.map((q) =>
                q.id === activeQuestion.id ? updater(q) : q,
              ),
            }
          : cp,
      ),
    );
  };

  const handleChangeQuestionType = (nextType: QuestionType) => {
    updateActiveQuestion((q) => {
      if (nextType === 'true_false') {
        return {
          ...q,
          question_type: 'true_false',
          options_json: TRUE_FALSE_OPTIONS.map((o) => ({ ...o })),
          correct_answer_json: { optionId: 'true' },
        };
      }
      const nextOptions =
        q.question_type === 'true_false' || q.options_json.length < 2
          ? [
              { id: generateId('opt'), label: 'Opción 1' },
              { id: generateId('opt'), label: 'Opción 2' },
            ]
          : q.options_json;
      return {
        ...q,
        question_type: nextType,
        options_json: nextOptions,
        correct_answer_json:
          nextType === 'multiple_choice'
            ? { optionIds: [nextOptions[0].id] }
            : { optionId: nextOptions[0].id },
      };
    });
  };

  const handleAddOption = () => {
    updateActiveQuestion((q) => ({
      ...q,
      options_json: [
        ...q.options_json,
        { id: generateId('opt'), label: `Opción ${q.options_json.length + 1}` },
      ],
    }));
  };

  const handleRemoveOption = (optionId: string) => {
    updateActiveQuestion((q) => {
      if (q.options_json.length <= 2) return q;
      const nextOptions = q.options_json.filter((o) => o.id !== optionId);
      if (q.question_type === 'multiple_choice') {
        const currentIds =
          'optionIds' in q.correct_answer_json ? q.correct_answer_json.optionIds : [];
        const filteredIds = currentIds.filter((id) => id !== optionId);
        return {
          ...q,
          options_json: nextOptions,
          correct_answer_json: {
            optionIds: filteredIds.length > 0 ? filteredIds : [nextOptions[0].id],
          },
        };
      }
      const currentId =
        'optionId' in q.correct_answer_json ? q.correct_answer_json.optionId : '';
      return {
        ...q,
        options_json: nextOptions,
        correct_answer_json: {
          optionId: currentId === optionId ? nextOptions[0].id : currentId,
        },
      };
    });
  };

  const handleAddQuestionToCheckpoint = () => {
    if (!selectedCheckpoint) return;
    const newQ = createEmptyQuestion('single_choice');
    const nextIdx = selectedCheckpoint.questions.length;
    setCheckpoints((prev) =>
      prev.map((cp) =>
        cp.id === selectedCheckpoint.id
          ? { ...cp, questions: [...cp.questions, newQ] }
          : cp,
      ),
    );
    setSelectedQuestionIdx(nextIdx);
  };

  const handleDeleteActiveQuestion = () => {
    if (!selectedCheckpoint || selectedCheckpoint.questions.length <= 1 || !activeQuestion) {
      return;
    }
    setCheckpoints((prev) =>
      prev.map((cp) =>
        cp.id === selectedCheckpoint.id
          ? {
              ...cp,
              questions: cp.questions.filter((q) => q.id !== activeQuestion.id),
            }
          : cp,
      ),
    );
    setSelectedQuestionIdx(0);
  };

  const handleSave = () => {
    setError(null);
    setSavedSlug(null);

    if (!title.trim()) {
      setError('Escribe un título para la actividad.');
      return;
    }
    if (!selectedVideo) {
      setError('Selecciona un video del catálogo reutilizable de ImageKit.');
      return;
    }
    if (checkpoints.length === 0) {
      setError('Agrega al menos una pausa en la línea de tiempo.');
      return;
    }

    for (const cp of checkpoints) {
      for (const q of cp.questions) {
        if (!q.prompt.trim()) {
          setSelectedCheckpointId(cp.id);
          setError(
            `Completa el enunciado de la pregunta en la pausa ${formatTimestamp(cp.timestamp_seconds)}.`,
          );
          return;
        }
        if (q.question_type !== 'true_false') {
          if (q.options_json.some((o) => !o.label.trim())) {
            setSelectedCheckpointId(cp.id);
            setError(
              `Todas las opciones deben tener texto en la pausa ${formatTimestamp(cp.timestamp_seconds)}.`,
            );
            return;
          }
          if (
            q.question_type === 'multiple_choice' &&
            (!('optionIds' in q.correct_answer_json) ||
              q.correct_answer_json.optionIds.length === 0)
          ) {
            setSelectedCheckpointId(cp.id);
            setError(
              `Marca al menos una respuesta correcta en la pausa ${formatTimestamp(cp.timestamp_seconds)}.`,
            );
            return;
          }
        }
      }
    }

    const saved = onSaveActivity({
      id: existingBundle?.activity.id,
      title,
      slug: slug || title,
      video_id: selectedVideo.id,
      description: description || null,
      language: language || null,
      level: level || null,
      is_published: isPublished,
      checkpoints,
    });

    setSlug(saved.slug);
    setSavedSlug(saved.slug);
  };

  const handleCopySavedLink = async () => {
    if (!savedSlug) return;
    try {
      await navigator.clipboard.writeText(
        `${window.location.origin}/actividad/${savedSlug}`,
      );
    } catch {
      // Ignorar si clipboard no está disponible
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  if (activityId && !existingBundle) {
    return (
      <main className="mx-auto max-w-3xl px-6 py-20 text-center">
        <h1 className="font-display text-3xl font-semibold text-slate-950">
          Actividad no encontrada
        </h1>
        <button
          type="button"
          onClick={() => onNavigate('/admin')}
          className="mt-6 inline-flex min-h-[40px] items-center rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white"
        >
          Volver al panel docente
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-6 py-8">
      {/* Cabecera de acción */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex flex-col gap-1">
          <button
            type="button"
            onClick={() => onNavigate('/admin')}
            className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-slate-950"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Panel docente
          </button>
          <h1 className="font-display text-2xl font-semibold text-slate-950 sm:text-3xl">
            {existingBundle ? 'Editar actividad' : 'Nueva actividad interactiva'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {savedSlug && (
            <button
              type="button"
              onClick={() => onNavigate(`/actividad/${savedSlug}`)}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-900 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Abrir vista estudiante
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            Guardar actividad
          </button>
        </div>
      </div>

      {/* Mensajes de validación o guardado */}
      {error && (
        <div
          className="mb-6 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {savedSlug && (
        <div
          className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-950"
          role="status"
        >
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>
              Actividad guardada. Enlace público:{' '}
              <span className="font-mono text-xs font-medium">
                /actividad/{savedSlug}
              </span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopySavedLink}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-emerald-300 bg-white px-3 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 whitespace-nowrap shrink-0"
            >
              {copiedLink ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Copiado
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copiar enlace
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Estudio 2 columnas */}
      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
        {/* Columna izquierda: selector de video + reproductor + pausas */}
        <section className="flex flex-col gap-5 lg:col-span-7">
          {/* Selector reutilizable de video */}
          <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex flex-1 flex-col gap-1.5">
              <label
                htmlFor="video-select"
                className="text-xs font-semibold text-slate-700"
              >
                Video base del catálogo (ImageKit)
              </label>
              <select
                id="video-select"
                value={videoId}
                onChange={(e) => {
                  setVideoId(e.target.value);
                  const chosen = db.videos.find((v) => v.id === e.target.value);
                  if (chosen) {
                    if (!language) setLanguage(chosen.language || '');
                    if (!level) setLevel(chosen.level || '');
                  }
                }}
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              >
                {db.videos.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.title} ({formatTimestamp(v.duration_seconds)})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/admin/videos')}
              className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Subir video nuevo
            </button>
          </div>

          {selectedVideo ? (
            <>
              <InteractiveVideoPlayer
                video={selectedVideo}
                checkpoints={previewCheckpoints}
                mode="builder"
                autoPauseEnabled={false}
                onTimeUpdate={setCurrentPlayhead}
                externalSeekRequest={seekRequest}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
                <p className="text-xs text-slate-600">
                  Pausa el video en el segundo exacto y registra un checkpoint interactivo.
                </p>
                <button
                  type="button"
                  onClick={handleAddCheckpointAtCurrent}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Agregar pausa en{' '}
                  <span className="font-mono tabular-nums">
                    {formatTimestamp(currentPlayhead)}
                  </span>
                </button>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
              No hay videos en el catálogo. Ve a{' '}
              <button
                type="button"
                onClick={() => onNavigate('/admin/videos')}
                className="font-semibold text-teal-800 underline"
              >
                /admin/videos
              </button>{' '}
              para subir el primero.
            </div>
          )}

          {/* Lista cronológica de pausas */}
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="mb-3 flex items-baseline justify-between gap-3 border-b border-slate-100 pb-3">
              <h2 className="text-sm font-semibold text-slate-950">
                Pausas registradas
              </h2>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {checkpoints.length}
              </span>
            </div>

            {checkpoints.length === 0 ? (
              <p className="py-4 text-sm text-slate-500">
                Todavía no hay pausas. Reproduce el video y pulsa «Agregar pausa» en el segundo deseado.
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-slate-100">
                {checkpoints.map((cp, idx) => {
                  const isSelected = cp.id === selectedCheckpointId;
                  return (
                    <li
                      key={cp.id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-lg px-3 py-2.5 transition-colors ${
                        isSelected ? 'bg-teal-50/70' : 'hover:bg-slate-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCheckpointId(cp.id);
                          setSelectedQuestionIdx(0);
                        }}
                        className="flex min-w-0 flex-1 items-center gap-3 text-left"
                      >
                        <span className="font-mono text-xs font-semibold tabular-nums text-teal-800 shrink-0">
                          {formatTimestamp(cp.timestamp_seconds)}
                        </span>
                        <span className="truncate text-sm font-medium text-slate-900">
                          {cp.questions[0]?.prompt.trim() || `Pausa ${idx + 1} sin enunciado`}
                        </span>
                        <span className="hidden text-xs text-slate-500 sm:inline whitespace-nowrap shrink-0">
                          {cp.questions.length} preg.
                        </span>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <input
                          type="number"
                          min={0}
                          max={Math.round(selectedVideo?.duration_seconds || 3600)}
                          value={Math.round(cp.timestamp_seconds)}
                          onChange={(e) => handleTimestampChange(cp.id, e.target.value)}
                          aria-label={`Segundo de pausa ${idx + 1}`}
                          className="h-8 w-16 rounded-md border border-slate-300 bg-white px-2 font-mono text-xs tabular-nums text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedCheckpointId(cp.id);
                            setSeekRequest({
                              id: Date.now(),
                              seconds: cp.timestamp_seconds,
                              openOverlay: true,
                            });
                          }}
                          className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                          title="Probar overlay con blur"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          Probar
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCheckpoint(cp.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 hover:border-red-300 hover:text-red-700"
                          aria-label={`Eliminar pausa ${idx + 1}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>

        {/* Columna derecha: metadatos + editor dinámico de pregunta */}
        <aside className="flex flex-col gap-6 lg:col-span-5">
          {/* Datos de la actividad */}
          <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="border-b border-slate-100 pb-2.5 text-sm font-semibold text-slate-950">
              Datos de la actividad
            </h2>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="act-title" className="text-xs font-semibold text-slate-700">
                Título
              </label>
              <input
                id="act-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Pedir en una cafetería de Madrid"
                className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-700/20"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="act-slug" className="text-xs font-semibold text-slate-700">
                Ruta pública (slug)
              </label>
              <div className="flex items-center overflow-hidden rounded-lg border border-slate-300 bg-white focus-within:border-teal-700 focus-within:ring-2 focus-within:ring-teal-700/20">
                <span className="border-r border-slate-200 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-500">
                  /actividad/
                </span>
                <input
                  id="act-slug"
                  type="text"
                  value={slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(slugify(e.target.value));
                  }}
                  className="min-h-[40px] flex-1 bg-transparent px-2.5 font-mono text-xs text-slate-900 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="act-lang" className="text-xs font-semibold text-slate-700">
                  Idioma
                </label>
                <input
                  id="act-lang"
                  type="text"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="act-level" className="text-xs font-semibold text-slate-700">
                  Nivel
                </label>
                <input
                  id="act-level"
                  type="text"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="act-desc" className="text-xs font-semibold text-slate-700">
                Instrucción o resumen breve
              </label>
              <textarea
                id="act-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Qué practicará el estudiante durante el video."
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                checked={isPublished}
                onChange={(e) => setIsPublished(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-teal-700"
              />
              Publicar actividad en el catálogo y permitir acceso por enlace
            </label>
          </section>

          {/* Editor de pregunta del checkpoint seleccionado */}
          <section className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
              <h2 className="text-sm font-semibold text-slate-950">
                {selectedCheckpoint
                  ? `Pregunta · Pausa ${formatTimestamp(selectedCheckpoint.timestamp_seconds)}`
                  : 'Editor de pregunta'}
              </h2>
              {selectedCheckpoint && (
                <button
                  type="button"
                  onClick={handleAddQuestionToCheckpoint}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-800 hover:text-teal-950 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Otra pregunta
                </button>
              )}
            </div>

            {!selectedCheckpoint || !activeQuestion ? (
              <p className="py-4 text-sm text-slate-500">
                Selecciona una pausa de la lista o agrega una nueva desde el reproductor.
              </p>
            ) : (
              <div className="flex flex-col gap-4">
                {selectedCheckpoint.questions.length > 1 && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
                      {selectedCheckpoint.questions.map((q, idx) => (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setSelectedQuestionIdx(idx)}
                          className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                            idx === selectedQuestionIdx
                              ? 'bg-white text-slate-950 shadow-sm'
                              : 'text-slate-600 hover:text-slate-950'
                          }`}
                        >
                          P{idx + 1}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={handleDeleteActiveQuestion}
                      className="text-xs font-medium text-red-700 hover:underline"
                    >
                      Quitar pregunta
                    </button>
                  </div>
                )}

                {/* Selector de tipo de pregunta */}
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-semibold text-slate-700">
                    Tipo de pregunta
                  </span>
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
                    {(['true_false', 'single_choice', 'multiple_choice'] as QuestionType[]).map(
                      (type) => (
                        <button
                          key={type}
                          type="button"
                          onClick={() => handleChangeQuestionType(type)}
                          className={`rounded-md px-2 py-1.5 text-[11px] font-semibold transition-colors ${
                            activeQuestion.question_type === type
                              ? 'bg-white text-slate-950 shadow-sm'
                              : 'text-slate-600 hover:text-slate-950'
                          }`}
                        >
                          {QUESTION_TYPE_LABELS[type]}
                        </button>
                      ),
                    )}
                  </div>
                </div>

                {/* Enunciado */}
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="q-prompt"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Enunciado
                  </label>
                  <textarea
                    id="q-prompt"
                    rows={2}
                    value={activeQuestion.prompt}
                    onChange={(e) =>
                      updateActiveQuestion((q) => ({ ...q, prompt: e.target.value }))
                    }
                    placeholder="Escribe la pregunta que verá el estudiante al pausar el video."
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>

                {/* Opciones y respuesta(s) correcta(s) */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">
                      {activeQuestion.question_type === 'multiple_choice'
                        ? 'Opciones (marca las correctas)'
                        : 'Opciones (marca la correcta)'}
                    </span>
                    {activeQuestion.question_type !== 'true_false' && (
                      <button
                        type="button"
                        onClick={handleAddOption}
                        className="text-xs font-semibold text-teal-800 hover:underline"
                      >
                        + Añadir opción
                      </button>
                    )}
                  </div>

                  <div className="flex flex-col gap-2">
                    {activeQuestion.options_json.map((option) => {
                      const isChecked =
                        activeQuestion.question_type === 'multiple_choice'
                          ? 'optionIds' in activeQuestion.correct_answer_json &&
                            activeQuestion.correct_answer_json.optionIds.includes(option.id)
                          : 'optionId' in activeQuestion.correct_answer_json &&
                            activeQuestion.correct_answer_json.optionId === option.id;

                      const toggleCorrect = () => {
                        updateActiveQuestion((q) => {
                          if (q.question_type === 'multiple_choice') {
                            const prevIds =
                              'optionIds' in q.correct_answer_json
                                ? q.correct_answer_json.optionIds
                                : [];
                            const nextIds = prevIds.includes(option.id)
                              ? prevIds.filter((id) => id !== option.id)
                              : [...prevIds, option.id];
                            return { ...q, correct_answer_json: { optionIds: nextIds } };
                          }
                          return { ...q, correct_answer_json: { optionId: option.id } };
                        });
                      };

                      return (
                        <div key={option.id} className="flex items-center gap-2">
                          <input
                            type={
                              activeQuestion.question_type === 'multiple_choice'
                                ? 'checkbox'
                                : 'radio'
                            }
                            name={`correct-${activeQuestion.id}`}
                            checked={isChecked}
                            onChange={toggleCorrect}
                            aria-label={`Marcar "${option.label}" como correcta`}
                            className="h-4 w-4 shrink-0 accent-teal-700"
                          />
                          <input
                            type="text"
                            value={option.label}
                            disabled={activeQuestion.question_type === 'true_false'}
                            onChange={(e) =>
                              updateActiveQuestion((q) => ({
                                ...q,
                                options_json: q.options_json.map((o) =>
                                  o.id === option.id
                                    ? { ...o, label: e.target.value }
                                    : o,
                                ),
                              }))
                            }
                            className="min-h-[38px] flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 disabled:bg-slate-50 disabled:text-slate-700 focus:border-teal-700 focus:outline-none"
                          />
                          {activeQuestion.question_type !== 'true_false' &&
                            activeQuestion.options_json.length > 2 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveOption(option.id)}
                                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-red-50 hover:text-red-700"
                                aria-label="Eliminar opción"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Explicación opcional */}
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="q-explanation"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Explicación al estudiante (opcional)
                  </label>
                  <textarea
                    id="q-explanation"
                    rows={2}
                    value={activeQuestion.explanation || ''}
                    onChange={(e) =>
                      updateActiveQuestion((q) => ({
                        ...q,
                        explanation: e.target.value,
                      }))
                    }
                    placeholder="Feedback breve que aparece tras comprobar la respuesta."
                    className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </section>
        </aside>
      </div>
    </main>
  );
}
