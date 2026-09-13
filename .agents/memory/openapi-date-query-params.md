---
name: OpenAPI date query parameters
description: A code-generation mismatch to check when adding date or date-time query parameters.
---

OpenAPI query parameters marked with a date or date-time format can generate server-side Zod schemas that expect `Date` instances, even though Express supplies query parameters as strings.

**Why:** This mismatch can make every valid HTTP request fail validation before the route runs.

**How to apply:** After adding formatted date query parameters, inspect the generated Zod schema and test it with string values from an actual URL. If it does not coerce, use a string contract and validate/parse at the route boundary.