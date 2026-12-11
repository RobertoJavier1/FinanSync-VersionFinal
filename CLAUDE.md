# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Read and follow [AGENTS.md](AGENTS.md) first**: it holds the rules every change must respect (no new dependencies without approval, no financial calculations in React components, never touch the production Supabase, defensive parsing of Vertex responses, nothing outside the active phase).

## Commands

```bash
npm run dev      # dev server on http://localhost:3000
npm run build    # production build (also type-checks; tsconfig is strict, noEmit)
npx tsc --noEmit # type check only, faster than a build
npm start        # serve the production build
npm run lint     # eslint . (config in eslint.config.mjs, Next.js rules via FlatCompat)
npm test         # vitest run: tests live in __tests__/ folders next to the code (vitest.config.mts)
npx vitest run lib/__tests__/vertex.test.ts   # a single test file
```

Before a PR, run `npm run lint`, `npx tsc --noEmit`, `npm test` and `npm run build`; `cloudbuild.yaml` runs the first three before building the image and stops the deploy if any fails. Tests cover pure functions in `lib/` with fake data, never real Supabase or Google Cloud calls. Also verify changes by running the app.

Local env: copy `.env.local.example` to `.env.local`, pointing at the **`finansync-dev`** Supabase project. Production (finansync.me) uses a separate Supabase project; local work must never point at it.

## Architecture

Next.js 15 App Router + React 18 + TypeScript + Tailwind, Supabase (Postgres + Auth) as the database, deployed as a standalone container on Google Cloud Run. Code, comments, identifiers and UI text are in Spanish.

### Data flow (client side)

Pages never call Supabase directly. The layering is:

1. `lib/<entidad>.ts` (`transacciones`, `presupuestos`, `metas`, `categorias`, `reportes`) — CRUD against Supabase with the browser client (`lib/supabase/client.ts`). Each maps DB rows (snake_case, `id_*` columns) to a camelCase interface used by the UI.
2. `hooks/use<Entidad>.ts` — TanStack Query wrappers. Query keys follow `['<entidad>', userId, ...filters]` (e.g. `['transacciones', userId, mes, anio]`) and use `enabled: !!userId`.
3. Pages — read via hooks; after a mutation they call `queryClient.invalidateQueries({ queryKey: ['<entidad>', userId] })`. Keep this key convention so invalidation by prefix keeps working across pages.

**Categories are referenced by name in the UI but by id in the DB.** `lib/categorias.ts` translates name ↔ id (`asegurarCategoria` creates one on the fly). Transactions whose category was deleted show `SIN_CATEGORIA` (FK is `ON DELETE SET NULL`; presupuestos FK is `CASCADE`). Categories live only in the `categorias` table (`usuarios.categorias` and its two triggers were dropped in `0006`).

`Meta.completada` is computed when reading (`monto_actual >= objetivo`); there is no DB column.

### Global state (`context/`)

`app/(app)/layout.tsx` wraps the private area in `FinanzasProvider` → `PeriodoProvider` → `NotifProvider` → `ConfirmProvider` (inside `AuthContext`/`ThemeContext`). Notably:
- `FinanzasContext` — user currency, categories, and `convertir`/`formatear`. Each transaction stores its `moneda_origen` and is **converted at render time** using rates from `/api/tipo-cambio` (jsDelivr, cached 24 h in memory). Supported: GTQ, MXN, USD, EUR, COP, ARS.
- `PeriodoContext` — selected month/year shared across pages.
- `ConfirmContext` — the custom modal every delete action must use.

### Auth and Supabase clients

- `middleware.ts` refreshes the session with `getUser()` (not `getSession()`) and redirects; public routes are listed in `RUTAS_PUBLICAS`. A new public route must be added there.
- `lib/supabase/client.ts` (browser), `server.ts` (route handlers, respects RLS via cookies), `admin.ts` (service_role, bypasses RLS — **only** for the monthly statement job).
- API routes re-validate the session server-side; don't rely on the middleware alone.
- All five tables have RLS (`auth.uid() = id_usuario`). Account deletion goes through the `eliminar_mi_cuenta()` RPC.

### Database

Schema lives in `supabase/migrations/` as numbered SQL files run manually in the Supabase SQL Editor (no migration CLI). Add new changes as the next numbered file, run them on `finansync-dev` first and on production only after they work. Depending on project settings, Supabase may not grant table privileges to the API roles (it happened on `finansync-dev`); `0005` grants them explicitly to `authenticated`, so new tables need their own grants too. Reports use SQL functions (`0003_reportes.sql`, `security invoker`); the monthly job uses `SECURITY DEFINER` functions (`0004`) callable only with service_role. `lib/supabase/types.ts` holds the table types and must be updated by hand.

### Google Cloud integrations (server-only, `app/api/*`)

- `lib/google-auth.ts` — `credencialesRuntime()`: uses the `GCP_RUNTIME_*` key locally, Application Default Credentials on Cloud Run (no keys in production). Each task uses its own service account (runtime, storage, scheduler, deployer).
- `lib/vertex.ts` — all Gemini calls go through Vertex AI (not AI Studio). `llamarVertexConRespaldo()` tries `MODELOS_GEMINI` in order (primary `gemini-3.8-flash`, fallback `gemini-3.5-flash`): 5xx retries once, 429/404/45 s timeout jumps to the next model. Endpoint is `global` by default (`VERTEX_LOCATION`).
- Invoice scanning (`/api/facturas`): Cloud Vision OCR (`lib/vision.ts`) first, then only the text goes to Gemini; full image only if OCR yields little text. Images go to a private GCS bucket (`lib/gcs.ts`) and are viewed through 15-minute signed URLs.
- `/api/chat` sends precomputed monthly figures and a system prompt restricted to finance topics.
- `/api/reportes/mensual` — triggered by Cloud Scheduler on day 1; authorized by Google OIDC token (`REPORTE_SERVICE_ACCOUNT`) or `REPORTE_CRON_TOKEN`, builds a PDF per user (`lib/estado-cuenta.ts`) and emails it via Resend (`lib/correo.ts`). Without `RESEND_API_KEY` it only logs. One user's failure must not stop the others.
- Server logs are JSON with a `severity` field so Cloud Logging classifies them; alert policies are in `monitoring/`.

PDFs are drawn with jsPDF from computed data (not screenshots): client-side in Reportes, server-side for the monthly statement.

### Deployment

Push to `main` → Cloud Build trigger runs `cloudbuild.yaml` (Docker build → Artifact Registry → `gcloud run deploy finansync`, `us-central1`). `NEXT_PUBLIC_*` vars are baked in at build time as Docker build args (`_SUPABASE_URL`, `_SUPABASE_ANON_KEY` substitutions); runtime secrets are Cloud Run env vars. `next.config.ts` uses `output: 'standalone'` and sets security headers (no CSP on purpose).
