# Errors and Validation — Cheat Sheet

```ts
import { z } from "zod";
const CreateOrder = z.strictObject({                       // unknown fields are errors
  email: z.email().max(254),
  items: z.array(z.strictObject({ sku: z.string().min(1).max(40), qty: z.number().int().min(1).max(1000) })).min(1).max(100),
});
type CreateOrder = z.infer<typeof CreateOrder>;
const r = CreateOrder.safeParse(body);
if (!r.success) return problem(422, r.error.issues);
```

That is Zod 4 syntax. In Zod 3, use `z.object({…}).strict()` and `z.string().email()`.

| Problem | Status | Example code |
|---|---|---|
| Not JSON | 400 | `invalid_json` |
| Field rules | 422 | `validation_failed` |
| Duplicate | 409 | `email_taken` |
| Too large | 413 | `body_too_large` |
| Bug | 500 | `internal` |
