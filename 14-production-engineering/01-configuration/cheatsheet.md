# Configuration — Cheat Sheet

```ts
// config.ts: the only file that reads process.env
import { z } from "zod";
const Schema = z.object({
  DATABASE_URL: z.string().url(),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  TIMEOUT_MS: z.coerce.number().int().min(100).max(60_000).default(5000),
  ENABLE_EMAILS: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});
const parsed = Schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Invalid configuration:\n" + parsed.error.issues.map((i) => ` - ${i.path.join(".")}: ${i.message}`).join("\n"));
  process.exit(1);
}
export const config = Object.freeze(parsed.data);
```

```ts
// dynamic reload with last known good
let current = initial;
async function reload() {
  const next = await store.fetch();
  const ok = DynamicSchema.safeParse(next);
  if (!ok.success) { log.error({ issues: ok.error.issues }, "config rejected, keeping last known good"); return; }
  current = Object.freeze(ok.data);
}
```

| Trap | Instead |
|---|---|
| `Boolean(env.X)` | `env.X === "true"` or a schema enum |
| `Number(env.X) \|\| 10` | integer regex or `z.coerce.number().int()` |
| `env === "production"` in code | a named setting |
| default for a required URL | `required`, no default |
| one error per deploy | collect all issues |

Layer order (later wins): defaults → file → environment → CLI flags.

Tools: zod · envalid · convict · node-config · `node --env-file=.env` (Node 20.6+)
