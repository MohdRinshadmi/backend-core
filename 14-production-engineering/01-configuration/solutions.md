# Configuration — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** The missing `DATABASE_URL` or the bad port, because they crash. The four silent ones may never be found, or only during an incident: the 30 s timeout when a dependency slows down, the emails when a customer complains.

**2.** It is a valid value. The schema parses `"false"` to `false`. The mistake only existed because ad-hoc code used `Boolean()`.

**3.** Instances only see the fix on their next poll, up to 30 s after it is pushed.

## B. Build

**4.** Walk the schema, and for each key print `secret ? "****" : value`, with the source layer. Never print the raw `process.env`.

**5.** From configuration too (an `EXPECTED_MAX_INSTANCES` setting, or the autoscaler's maximum). This is a cross-field check, run after individual fields are valid. Topic 03 shows why it matters at startup.

**6.** In `validateDyn`, compare with the current value: `next / current > 10 || current / next > 10` → reject, unless an override flag is set.

**7.** `grep -rn "process\.env" src --include=*.ts | grep -v "src/config.ts"` and exit non-zero on any match, or ESLint `no-restricted-properties` / `n/no-process-env`.

## C. Reason

**8.** Optional settings get defaults. Required ones (where to find the database, credentials) must not: a service that starts and writes to `localhost` or the wrong account is worse than one that refuses to start.

**9.** No. Flags change often, at runtime, per user. They need a flag system (Topic 02). Static settings are validated at startup and change only with a deploy.

**10.** Every difference is a bug that staging cannot catch. Remove the ones that are accidental, make the rest explicit and reviewed (one file per environment, diffed in code review), and keep staging's shape close to production's.
