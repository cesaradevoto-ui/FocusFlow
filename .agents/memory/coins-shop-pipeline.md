---
name: Coins/shop pipeline
description: Codegen + DB push steps that must follow spec/schema changes in this monorepo
---

**Rule:** Any change to `lib/api-spec/openapi.yaml` requires running `pnpm run codegen` in `lib/api-spec` (regenerates `@workspace/api-client-react` + zod). Any new table in `lib/db/src/schema/` requires `pnpm run push` in `lib/db`, or API routes fail with 500 "Failed query ... relation does not exist".

**Why:** A task added coins endpoints + schema but shipped without codegen or db push; frontend failed typecheck and `/api/coins` returned 500 until both were run.

**How to apply:** After merging or writing backend contract/schema changes, run both steps before testing the frontend. Theme ownership item ids live in `src/lib/shopItems.ts` (`theme-day/nature/space`); active theme persists in localStorage key `focusflow-active-theme`.
