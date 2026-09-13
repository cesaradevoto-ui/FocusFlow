# Memory Index

- [Coins/shop pipeline](coins-shop-pipeline.md) — API spec changes need codegen; DB schema changes need sync, but never accept a destructive Drizzle prompt without inspecting the live schema.
- [OpenAPI date query parameters](openapi-date-query-params.md) — Orval date-time query parameters may generate non-coercing server Zod dates; verify parsing against real HTTP strings.
