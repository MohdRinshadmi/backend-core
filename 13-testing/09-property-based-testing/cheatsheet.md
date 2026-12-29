# Property-Based Testing — Cheat Sheet

```ts
import fc from "fast-check";
import { test } from "node:test";
import assert from "node:assert/strict";

// round trip
test("decode reverses encode", () => {
  fc.assert(fc.property(fc.array(fc.string(), { minLength: 1 }), (row) => {
    assert.deepEqual(decode(encode(row)), row);
  }), { numRuns: 1000 });
});

// oracle: fast version against a simple one
fc.assert(fc.property(fc.uniqueArray(fc.integer()).map((xs) => xs.sort((a, b) => a - b)), fc.integer(),
  (xs, t) => (search(xs, t) >= 0) === xs.includes(t)));

// replay a failure
fc.assert(prop, { seed: -1819918769, path: "0:1:3" });  // values printed by the failing run

// stateful
fc.assert(fc.property(fc.commands([pushCmd, popCmd, clearCmd]), (cmds) => fc.modelRun(setup, cmds)));
```

| Property | Shape |
|---|---|
| Round trip | `decode(encode(x)) == x` |
| Invariant | output sorted, no overlaps, total preserved |
| Oracle | `fast(x) == simple(x)` |
| Idempotence | `f(f(x)) == f(x)` |
| Metamorphic | `total(cart + item) >= total(cart)` |
| Never crashes | result or validation error, never a throw |

| Generators (fast-check) | |
|---|---|
| `fc.integer({ min, max })` | numbers in a range |
| `fc.string()`, `fc.fullUnicodeString()` | text |
| `fc.array(arb, { minLength, maxLength })` | lists |
| `fc.record({ a: arb, b: arb })` | objects |
| `fc.constantFrom("a", "b")` | one of |
| `arb.map(f)` / `arb.filter(p)` / `arb.chain(f)` | derive (prefer `map` over `filter`) |

| Language | Library |
|---|---|
| TypeScript | fast-check |
| Python | Hypothesis |
| Java | jqwik |
| Rust | proptest |
| Go | rapid |
| Haskell | QuickCheck |
