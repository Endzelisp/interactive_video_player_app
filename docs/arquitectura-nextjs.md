# Arquitectura recomendada — Next.js App Router + Supabase + ImageKit

Este documento reúne el entregable técnico para migrar o inicializar la plataforma en **Next.js (App Router)** con **TypeScript estricto**, **Tailwind CSS**, **Supabase (PostgreSQL)** e **ImageKit**.

---

## 1. Estructura de carpetas recomendada (Server vs. Client Components)

```text
src/
├── app/
│   ├── layout.tsx                        # [Server] Fuente, metadatos, shell base
│   ├── globals.css                       # [CSS]    @import "tailwindcss" + tokens
│   ├── page.tsx                          # [Server] Catálogo público de actividades publicadas
│   ├── actividad/
│   │   └── [slug]/
│   │       ├── page.tsx                  # [Server] Carga actividad + video + checkpoints + preguntas
│   │       └── not-found.tsx             # [Server] Estado limpio si el slug no existe o es borrador
│   ├── login/
│   │   └── page.tsx                      # [Server/Client] Preparado para Supabase Auth (fase 2)
│   ├── admin/
│   │   ├── layout.tsx                    # [Server] Shell del panel docente (sin bloqueo en fase 1)
│   │   ├── page.tsx                      # [Server] Listado de actividades (todas: borrador y publicada)
│   │   ├── videos/
│   │   │   └── page.tsx                  # [Server] Catálogo reutilizable + subida a ImageKit
│   │   └── actividades/
│   │       ├── nueva/
│   │       │   └── page.tsx              # [Server] Carga lista de videos disponibles y monta el builder
│   │       └── [id]/
│   │           └── editar/
│   │               └── page.tsx          # [Server] Carga actividad completa y monta el builder
│   └── api/
│       ├── imagekit/
│       │   └── auth/
│       │       └── route.ts              # [Route Handler] Firma segura de subida ImageKit (token/expire/signature)
│       ├── videos/
│       │   ├── route.ts                  # [Route Handler] GET catálogo / POST registrar video tras subir
│       │   └── [id]/
│       │       └── route.ts              # [Route Handler] DELETE protegido por FK si está en uso
│       └── activities/
│           ├── route.ts                  # [Route Handler] GET / POST actividad + checkpoints + preguntas
│           └── [id]/
│               └── route.ts              # [Route Handler] GET / PATCH / DELETE actividad
├── components/
│   ├── layout/
│   │   └── TopBar.tsx                    # [Server] Navegación superior limpia de 3 zonas
│   ├── player/
│   │   ├── InteractiveVideoPlayer.tsx    # [Client] <video> HTML5, control de tiempo, anti-bucles de pausa
│   │   ├── TimelineMarkers.tsx           # [Client] Barra de progreso con marcadores por timestamp_seconds
│   │   ├── CheckpointOverlay.tsx         # [Client] Máscara backdrop-blur sobre el video en pausa
│   │   └── questions/
│   │       ├── QuestionRenderer.tsx      # [Client] Despacho dinámico según question_type
│   │       ├── TrueFalseQuestion.tsx     # [Client] Verdadero / Falso
│   │       ├── SingleChoiceQuestion.tsx  # [Client] Selección simple (radio)
│   │       └── MultipleChoiceQuestion.tsx# [Client] Selección múltiple (checkbox)
│   ├── admin/
│   │   ├── ActivitiesTable.tsx           # [Client] Copiar enlace, publicar/borrador, editar, eliminar
│   │   ├── VideoCatalogClient.tsx        # [Client] Reutilización y validación ImageKit
│   │   ├── ImageKitUploader.tsx          # [Client] Pide firma a /api/imagekit/auth y sube directo a ImageKit
│   │   └── ActivityBuilder.tsx           # [Client] Selector de video + captura de segundo + editor de preguntas
│   └── auth/
│       └── LoginForm.tsx                 # [Client] Fase 2: supabase.auth.signInWithPassword -> redirect /admin
├── lib/
│   ├── supabase/
│   │   ├── server.ts                     # createServerClient (@supabase/ssr) para Server Components / Routes
│   │   ├── client.ts                     # createBrowserClient para Client Components (Auth)
│   │   └── middleware.ts                 # Preparado (comentado en fase 1) para proteger /admin en fase 2
│   ├── imagekit/
│   │   ├── server.ts                     # Instancia privada ImageKit (privateKey solo servidor)
│   │   └── validation.ts                 # Valida https://ik.imagekit.io/... y rechaza YouTube/Vimeo
│   ├── queries/
│   │   ├── videos.ts                     # Consultas tipadas para catálogo y conteo de usos
│   │   └── activities.ts                 # Consultas tipadas por slug (pública) y por id (admin)
│   └── utils/
│       ├── slug.ts                       # Generación limpia de slugs
│       └── time.ts                       # Formato MM:SS y comparación precisa de timestamps
├── types/
│   └── database.ts                       # Tipos estrictos alineados 1:1 con supabase/schema.sql
└── middleware.ts                         # Fase 2: redirige /admin -> /login si no hay sesión
```

### Principio clave de separación Server vs. Client
- **Server Components** (`page.tsx`, `layout.tsx`, `TopBar`): realizan la lectura inicial de Supabase sin exponer claves ni cargar estado innecesario en el navegador.
- **Client Components** (`InteractiveVideoPlayer`, `ActivityBuilder`, `ImageKitUploader`, `ActivitiesTable`): aislados estrictamente a interacción con el `<video>` HTML5, temporizadores, overlay `backdrop-blur`, subida firmada y formularios dinámicos.

---

## 2. Variables de entorno (`.env.example`)

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=

NEXT_PUBLIC_IMAGEKIT_URL_ENDPOINT=https://ik.imagekit.io/<tu_id>
NEXT_PUBLIC_IMAGEKIT_PUBLIC_KEY=
IMAGEKIT_PRIVATE_KEY=
```

---

## 3. Plan de implementación paso a paso (archivo por archivo)

1. **Base del proyecto y configuración**
   - Inicializar Next.js App Router + TypeScript estricto + Tailwind CSS.
   - Configurar `next.config.ts` y `.env.example`.
2. **Base de datos y tipos**
   - Ejecutar `supabase/schema.sql` en el proyecto de Supabase.
   - Copiar `src/types/database.ts` (alineado con las 4 tablas normalizadas).
   - Crear `src/lib/supabase/server.ts` y `src/lib/supabase/client.ts`.
3. **Integración ImageKit (solo servidor para firma)**
   - Crear `src/lib/imagekit/server.ts` y `src/lib/imagekit/validation.ts`.
   - Implementar `src/app/api/imagekit/auth/route.ts` para generar `token`, `expire` y `signature` sin exponer `IMAGEKIT_PRIVATE_KEY`.
   - Crear `src/app/api/videos/route.ts` y `src/components/admin/ImageKitUploader.tsx`.
4. **Catálogo público y vista de estudiante**
   - Crear `src/lib/queries/activities.ts` (consulta por `slug` con `is_published = true`).
   - Construir `src/app/page.tsx` con el listado público y acceso directo a `/admin`.
   - Construir `src/components/player/` (`InteractiveVideoPlayer`, `TimelineMarkers`, `CheckpointOverlay` y `QuestionRenderer` + 3 componentes por tipo).
   - Conectar `src/app/actividad/[slug]/page.tsx`.
5. **Panel docente (`/admin`)**
   - Construir `src/app/admin/page.tsx` y `src/components/admin/ActivitiesTable.tsx`.
   - Construir `src/app/admin/videos/page.tsx` y `src/components/admin/VideoCatalogClient.tsx`.
   - Construir `src/components/admin/ActivityBuilder.tsx` y montarlo en `/admin/actividades/nueva/page.tsx` y `/admin/actividades/[id]/editar/page.tsx`.
   - Implementar guardado transaccional (Server Action o `/api/activities` vía RPC PostgreSQL) para sincronizar checkpoints y preguntas sin duplicados.
6. **Fase 2 — Seguridad con Supabase Auth**
   - Activar las políticas RLS comentadas en `supabase/schema.sql`.
   - Conectar `src/components/auth/LoginForm.tsx` en `/login` con redirección a `/admin`.
   - Activar `middleware.ts` para proteger `/admin` y validar sesión en todas las rutas de escritura (`/api/imagekit/auth`, `/api/videos`, `/api/activities`).
