# FocusFlow

An ADHD focus companion app — Pomodoro timers with growing tree animations (Forest-inspired), Todoist-style task management, weekly scheduling, and distraction blocking.

## Run & Operate

- `pnpm --filter @workspace/focus-app run dev` — run the frontend (port auto-assigned)
- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite + Wouter + Framer Motion + TailwindCSS
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `lib/api-spec/openapi.yaml` — single source of truth for all API contracts
- `lib/db/src/schema/` — Drizzle table schemas (tasks, focus_sessions, schedule_blocks, restrictions)
- `artifacts/api-server/src/routes/` — Express route handlers (tasks, sessions, schedule, restrictions, stats)
- `artifacts/focus-app/src/pages/` — React page components
- `artifacts/focus-app/src/index.css` — theme (forest green / amber palette CSS variables)

## Architecture decisions

- daysOfWeek on schedule blocks stored as JSON string in a text column (Drizzle/Postgres array adds complexity for minimal gain)
- Timer is fully local (countdown in React state); sessions are persisted on start/complete via API
- Stats endpoints compute on the fly from sessions + tasks — no materialized stats table
- Focus streak counted by consecutive distinct days with at least one completed focus session

## Product

- Dashboard with today's stats, streak counter, upcoming tasks, and quick timer CTA
- To-do list with priority (low/medium/high), due dates, and one-click completion
- Pomodoro timer with growing animated tree, break modes, and optional task linking
- Weekly schedule builder with color-coded blocks and per-block focus mode toggle
- App/site restriction list with per-entry active toggle

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- After any OpenAPI spec change, run `pnpm --filter @workspace/api-spec run codegen` before touching routes or frontend hooks
- After any `lib/*` schema change, run `pnpm run typecheck:libs` before checking artifact packages
- `daysOfWeek` is stored as JSON string in DB; the schedule route handles serialization/deserialization

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
