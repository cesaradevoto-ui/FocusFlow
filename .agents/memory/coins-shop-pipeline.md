---
name: Coins/shop pipeline
description: Codegen + DB push steps that must follow spec/schema changes in this monorepo
---

**Rule:** Any change to the API specification requires regenerating its clients. Any database schema change requires synchronizing the development database, but never accept a destructive Drizzle prompt without inspecting the live schema first.

**Why:** Missing code generation or database synchronization has caused typecheck failures and runtime query errors. Drizzle can also warn about adding an already-present unique constraint and offer to truncate valid data, so blindly accepting its prompt can destroy records.

**How to apply:** After backend contract or schema changes, regenerate/synchronize before frontend testing. If push prompts to truncate, compare the declared schema with live columns, indexes, and constraints; preserve data and reconcile drift explicitly.
