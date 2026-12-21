import { useCallback, useEffect, useState } from 'react';
import { TopBar } from './components/layout/TopBar';
import {
  addVideoToCatalog,
  deleteActivityById,
  deleteVideoFromCatalog,
  loadDatabase,
  resetDatabaseToSeed,
  toggleActivityPublished,
  upsertActivity,
  type UpsertActivityPayload,
} from './data/store';
import type { SeedPayload } from './data/seed';
import type { ActivityRow, VideoRow } from './types/database';
import { PublicCatalogPage } from './pages/PublicCatalogPage';
import { StudentActivityPage } from './pages/StudentActivityPage';
import { AdminActivitiesPage } from './pages/AdminActivitiesPage';
import { VideoCatalogPage } from './pages/VideoCatalogPage';
import { ActivityBuilderPage } from './pages/ActivityBuilderPage';
import { LoginPage } from './pages/LoginPage';

interface RouteMatch {
  fullPath: string;
  pathname: string;
  searchParams: URLSearchParams;
}

function parseCurrentLocation(): RouteMatch {
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  const searchParams = new URLSearchParams(window.location.search);
  return {
    fullPath: `${pathname}${window.location.search}`,
    pathname,
    searchParams,
  };
}

export default function App() {
  const [db, setDb] = useState<SeedPayload>(() => loadDatabase());
  const [route, setRoute] = useState<RouteMatch>(() => parseCurrentLocation());

  useEffect(() => {
    const onPopState = () => setRoute(parseCurrentLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: string) => {
    window.history.pushState({}, '', path);
    setRoute(parseCurrentLocation());
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleSaveActivity = useCallback(
    (payload: UpsertActivityPayload): ActivityRow => {
      const { nextDb, savedActivity } = upsertActivity(db, payload);
      setDb(nextDb);
      return savedActivity;
    },
    [db],
  );

  const handleTogglePublished = useCallback(
    (activityId: string) => {
      setDb((prev) => toggleActivityPublished(prev, activityId));
    },
    [],
  );

  const handleDeleteActivity = useCallback((activityId: string) => {
    setDb((prev) => deleteActivityById(prev, activityId));
  }, []);

  const handleAddVideo = useCallback(
    (video: Omit<VideoRow, 'id' | 'created_at'> & { id?: string }): VideoRow => {
      const { nextDb, savedVideo } = addVideoToCatalog(db, video);
      setDb(nextDb);
      return savedVideo;
    },
    [db],
  );

  const handleDeleteVideo = useCallback(
    (videoId: string): { ok: true } | { ok: false; reason: string } => {
      const result = deleteVideoFromCatalog(db, videoId);
      if (!result.ok) return result;
      setDb(result.nextDb);
      return { ok: true };
    },
    [db],
  );

  const handleResetDemo = useCallback(() => {
    setDb(resetDatabaseToSeed());
  }, []);

  const renderPage = () => {
    const { pathname, searchParams } = route;

    if (pathname === '/') {
      return <PublicCatalogPage db={db} onNavigate={navigate} />;
    }

    if (pathname === '/login') {
      return <LoginPage onNavigate={navigate} />;
    }

    if (pathname === '/admin') {
      return (
        <AdminActivitiesPage
          db={db}
          onNavigate={navigate}
          onTogglePublished={handleTogglePublished}
          onDeleteActivity={handleDeleteActivity}
          onResetDemoData={handleResetDemo}
        />
      );
    }

    if (pathname === '/admin/videos') {
      return (
        <VideoCatalogPage
          db={db}
          onNavigate={navigate}
          onAddVideo={handleAddVideo}
          onDeleteVideo={handleDeleteVideo}
        />
      );
    }

    if (pathname === '/admin/actividades/nueva') {
      return (
        <ActivityBuilderPage
          key={`new-${searchParams.get('videoId') || 'default'}`}
          preselectedVideoId={searchParams.get('videoId') || undefined}
          db={db}
          onNavigate={navigate}
          onSaveActivity={handleSaveActivity}
        />
      );
    }

    const editMatch = pathname.match(/^\/admin\/actividades\/([^/]+)\/editar$/);
    if (editMatch) {
      return (
        <ActivityBuilderPage
          key={`edit-${editMatch[1]}`}
          activityId={decodeURIComponent(editMatch[1])}
          db={db}
          onNavigate={navigate}
          onSaveActivity={handleSaveActivity}
        />
      );
    }

    const activityMatch = pathname.match(/^\/actividad\/([^/]+)$/);
    if (activityMatch) {
      return (
        <StudentActivityPage
          slug={decodeURIComponent(activityMatch[1])}
          db={db}
          onNavigate={navigate}
        />
      );
    }

    return <PublicCatalogPage db={db} onNavigate={navigate} />;
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F8FA] text-[#111827]">
      <TopBar currentPath={route.pathname} onNavigate={navigate} />

      <div className="flex-1">{renderPage()}</div>

      <footer className="mt-16 border-t border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-6 text-xs text-slate-500">
          <span className="font-medium text-slate-700">LinguaFrame</span>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => navigate('/')}
              className="hover:text-slate-900"
            >
              Catálogo
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="hover:text-slate-900"
            >
              Panel docente
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin/videos')}
              className="hover:text-slate-900"
            >
              Videos
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
