# Test Data and Isolation — Cheat Sheet

```ts
// factory
let n = 0;
export const user = (over: Partial<User> = {}): User => ({ id: ++n, email: `u-${crypto.randomUUID()}@test.example`, role: "member", ...over });
export const createUser = async (over: Partial<User> = {}) => db.insert(users).values(user(over)).returning();

// seeded random data
import { faker } from "@faker-js/faker";
const seed = Number(process.env.TEST_SEED ?? Date.now()); faker.seed(seed);
afterEach((t) => { if (t.failed) console.log(`replay with TEST_SEED=${seed}`); });

// restore shared state
const savedEnv = { ...process.env };
afterEach(() => { process.env = { ...savedEnv }; mock.restoreAll(); mock.timers.reset(); });
```

| Worker ID | |
|---|---|
| Vitest | `process.env.VITEST_POOL_ID` |
| Jest | `process.env.JEST_WORKER_ID` |
| node:test | `process.pid` (each file is a process) |
| Playwright | `testInfo.workerIndex` |

```bash
node --test --test-randomize                    # random order (recent Node versions)
node --test --test-randomize --test-random-seed=42   # replay one order
npx vitest --sequence.shuffle
npx jest --randomize
```

| Shared thing | Fix |
|---|---|
| Fixture object | factory per test |
| Rows | rollback / unique data / db per worker |
| `process.env` | save and restore |
| mocks, timers | restore in `afterEach` |
| files | temp dir per test |
| ports | port 0 |
