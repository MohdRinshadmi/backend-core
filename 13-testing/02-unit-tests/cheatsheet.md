# Unit Tests — Cheat Sheet

```ts
import { describe, test, beforeEach, mock } from "node:test";
import assert from "node:assert/strict";

describe("thing", () => {
  beforeEach(() => { /* fresh state for each test */ });
  test("rule in plain words", () => {
    assert.equal(actual, expected);               // ===
    assert.deepEqual(obj, { a: 1 });              // structure
    assert.throws(() => fn(), /message/);         // sync error
    await assert.rejects(asyncFn(), TypeError);   // async error
    assert.match(text, /pattern/);
  });
  test.skip("later"); test.todo("not written yet");
});

mock.timers.enable({ apis: ["Date", "setTimeout"], now: new Date("2026-01-15T13:59:00") });
mock.timers.tick(60_000);
mock.timers.reset();
```

```bash
node --test                          # *.test.{js,mjs,cjs}, test/ folder
node --test --watch
node --test --test-name-pattern="coupon"
node --test --experimental-test-coverage
npx tsx --test "src/**/*.test.ts"
```

| Vitest / Jest | node:test |
|---|---|
| `expect(a).toBe(b)` | `assert.equal(a, b)` |
| `expect(a).toEqual(b)` | `assert.deepEqual(a, b)` |
| `expect(fn).toThrow()` | `assert.throws(fn)` |
| `vi.useFakeTimers()` | `mock.timers.enable()` |
| `it.each(table)` | `for (const c of table) test(...)` |

Boundaries: empty · 0 · 1 · 2 · limit − 1 · limit · limit + 1 · negative · huge · missing · wrong type · unicode
