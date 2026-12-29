# Topic 01 — Configuration

> Configuration is code that skips code review, tests and type checks. Validate it at startup, all of it, and refuse to start when it is wrong.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Docs, articles, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

**A pilot's pre-flight checklist.**

The pilot does not discover in the air that the fuel tank is half full. Every setting is checked on the ground, in one pass, against a list, and the plane does not take off until the list is clean. A service should do the same with its configuration: check everything before it takes the first request, not on the first request that needs it.

## What configuration is

Configuration is everything that differs between deployments of the **same build**: database URLs, pool sizes, timeouts, log levels, feature switches, third-party endpoints, credentials. The Twelve-Factor App rule: keep it **out of the code**, and read it from the environment, so one image runs in development, staging and production unchanged (Module 11, Topic 09: build once, promote).

What is *not* configuration: things that are the same everywhere (business rules, routes), which belong in code where they are reviewed and tested.

## Where configuration goes wrong

From the script: six real mistakes in a deploy manifest, read the usual way, with `process.env.X ?? default` scattered through the code:

| Mistake | What ad-hoc reads do |
|---|---|
| `DATABASE_URL` missing | Crashes later, on the first query |
| `PORT=80800` | Crashes later, when `listen()` throws |
| `DB_POOL_MAX=2O` (letter O) | **Silently wrong**: `Number("2O")` is NaN, falls back to 10 |
| `REQUEST_TIMEOUT=5000` (app reads `REQUEST_TIMEOUT_MS`) | **Silently wrong**: the 30 s default applies |
| `ENABLE_EMAILS=false` | **Silently wrong**: `Boolean("false")` is `true` |
| `LOG_LEVEL=verbose` | **Silently wrong**: not a level the logger knows |

None is caught at startup. Two crash later, and four never crash: they make the service behave differently from what everyone believes. The silent ones are the dangerous ones: a 30 s timeout that should be 5 s turns a slow dependency into an outage (Module 07, Topic 09).

## Validate once, at startup

Put every setting in **one schema**: name, type, range, default, required or not, secret or not. Parse the environment once, at startup, into a typed, frozen object. Everything else imports that object and never touches `process.env`.

```ts
import { z } from "zod";

const Config = z.object({
  DATABASE_URL: z.string().url(),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DB_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
  REQUEST_TIMEOUT_MS: z.coerce.number().int().min(100).max(60_000).default(5000),
  ENABLE_EMAILS: z.enum(["true", "false"]).default("false").transform((v) => v === "true"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

export const config = Object.freeze(Config.parse(process.env));   // throws, with every problem, before listen()
```

From the script, the same six mistakes through a schema:

| | Ad-hoc reads | One schema at startup |
|---|---|---|
| Caught before taking traffic | 0 | **5**, in one message |
| Silently wrong | 4 | 0 |

The sixth, `ENABLE_EMAILS=false`, is simply parsed correctly. The typo is caught because the loader also warns about **unknown variables that look like known ones** (`REQUEST_TIMEOUT` → did you mean `REQUEST_TIMEOUT_MS`?).

Report **all** problems at once. Fixing one error per deploy, six times, is how a five-minute fix takes an afternoon.

A process that refuses to start is the best possible failure: the rollout stops at the first pod (Module 11, Topic 05), the old version keeps serving, and the error message names the problem.

## Layers and provenance

Most services combine sources. The usual order, later wins:

1. Defaults in code
2. A file per environment (`config/production.json`)
3. Environment variables
4. Command-line flags

From the script, the merged result, printed with where each value came from:

```
port               = 3000   (from defaults)
logLevel           = debug  (from command line)
dbPoolMax          = 25     (from environment)
requestTimeoutMs   = 3000   (from config/production.json)
```

With four layers, "why is the pool 25?" is a real question. Log the effective configuration at startup, with sources, and **mask secrets** (Module 08, Topic 11). Keep the number of layers small: every extra layer is one more place a value can hide.

## Static and dynamic configuration

| | Static | Dynamic |
|---|---|---|
| Read | Once, at startup | Polled or pushed while running |
| Examples | Database URL, port, pool size | Timeouts, rate limits, feature flags (Topic 02) |
| Change by | Restart (a deploy) | A push to a config store |
| Safety net | The rollout stops at the first broken pod | **None, unless you build it** |

Dynamic configuration is powerful and dangerous: one push reaches every instance in seconds, with no canary. From the script, 60 instances poll a store every 30 s. Someone pushes `requestTimeoutMs: 0` (meant `2000`) and the fix arrives 200 s later:

| Reload behaviour | Requests failed (of 240,000) |
|---|---|
| Apply whatever arrives | **121,500** |
| Validate, keep the **last known good** value | **0**, and 405 rejected reloads in the log |

Many large outages started with a configuration push that skipped the checks a code deploy would have had. Treat dynamic configuration like code:

- Validate every reload with the same schema. Reject it and keep the last known good value.
- Roll it out gradually (some instances first), like a canary.
- Version it, review it, and be able to roll back with one action.

## Per-environment differences

- Keep environments as similar as possible. Every difference between staging and production is a bug staging cannot find.
- Do not branch on the environment name in code (`if (env === "production")`). Make the behaviour a setting: `ENABLE_EMAILS`, not `NODE_ENV === "production"`.
- `NODE_ENV=production` is for libraries (Express caches views and hides stack traces). It is not your app's environment name.
- Secrets come from a secret manager at runtime, never from the image or the repository (Module 08, Topic 11).

## In production

- One schema, one loader, one frozen config object. `process.env` is read in exactly one file (a lint rule can enforce it).
- The service refuses to start on invalid configuration, and prints every problem.
- The effective configuration is logged at startup with sources, secrets masked.
- Dynamic configuration is validated on reload, rolled out gradually, versioned and reversible.
- A `.env.example` (or the schema itself) documents every setting.

## Common mistakes

- `process.env.X` read in many places, each with its own default.
- `Boolean(process.env.FLAG)`: `"false"` and `"0"` are true.
- `Number(x) || default`: hides typos like `2O`.
- Required settings with defaults ("localhost" in production).
- Failing on the first error only.
- Dynamic config pushed to every instance at once, without validation.
- `if (NODE_ENV === "production")` sprinkled through the code.

## Advantages and disadvantages

**Advantages**

- Broken deploys stop at the first pod, with a clear message.
- One place documents every setting, its type and its default.
- The same build runs everywhere.

**Disadvantages**

- A schema to maintain as settings change.
- Strict validation can block a deploy over a setting nobody uses any more (delete it).

## When to use it, and when not

**Use it when**

- Always. Even a small service has a database URL and a port.

**Avoid it when**

- Not avoidable, but keep it proportionate: a script with two settings does not need four layers.

## Interview questions

**Why validate configuration at startup instead of when it is used?** A setting used rarely (a timeout on an error path, a weekly job) fails days later, in production, far from the deploy that broke it. At startup the deploy stops at the first instance, the old version keeps running, and the error names the problem.

**What is "last known good" configuration?** When a dynamic configuration reload fails validation, the instance keeps the previous valid configuration instead of applying the bad one, and reports the rejection. A bad push then changes nothing instead of breaking every instance at once.

## Exercises

1. Why is `Number(process.env.X) || 10` worse than a crash?
2. A setting `MAX_UPLOAD_MB` is read only by the upload endpoint. Where should it be validated?

<details><summary>Answers</summary>

1. It turns invalid input (`"2O"`, `"ten"`) into a default nobody chose, and nothing tells you. It also turns a deliberate `0` into 10.
2. In the startup schema with everything else. Otherwise the first upload after a bad deploy finds the problem.
</details>

## Summary

Configuration is everything that changes between deployments of one build. Read with scattered `process.env` reads, six real mistakes produced no startup error, two late crashes and four silently wrong values. One schema validated at startup caught five in one message and parsed the sixth correctly. Layer sources in a fixed order and log where each value came from. Dynamic configuration skips every safety net of a deploy: a bad timeout push failed 121,500 of 240,000 requests when applied as-is, and none when reloads were validated and the last known good value kept.

## Quiz

1. What belongs in configuration, and what does not?
2. What does `Boolean("false")` return?
3. Why report all configuration errors at once?
4. What is the usual layer order?
5. Why is dynamic configuration riskier than a deploy?

<details><summary>Quiz answers</summary>

1. What differs between deployments of the same build belongs in configuration. Rules that are the same everywhere belong in code.
2. `true`: every non-empty string is truthy.
3. So one deploy fixes everything, instead of one problem per deploy.
4. Defaults, then a file, then environment variables, then command-line flags. Later wins.
5. A push reaches every instance in seconds, without a canary or a readiness check stopping it, unless you add validation and gradual rollout.

</details>

## Runnable code

- [code/config.ts](code/config.ts): Six mistakes read ad hoc against one validated schema, four layers with provenance, and a bad dynamic config push to 60 instances with and without last known good

---

← [Module index](../) · [Feature Flags](../02-feature-flags/) →
