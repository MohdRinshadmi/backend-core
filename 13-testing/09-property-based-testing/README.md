# Topic 09 — Property-Based Testing

> Example tests check the cases you thought of. Property tests state a rule that must always hold, then let the computer look for the case you did not think of, and shrink it to the smallest one that breaks.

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

**Checking a translator.**

You could prepare 20 sentences with their correct translations and compare. Or you could take any text at all, translate it to French and back, and check that you get the same meaning. The second check needs no answer key, works on texts you never prepared, and the strangest texts (names, numbers, jokes) are exactly where it finds problems.

## The problem

An example test is one input and one expected output, both chosen by the person who wrote the code. The same person tends to miss the same cases in the code and in the tests: the empty list, the quote character, the value at the boundary.

From the script, three functions, each with hand-written example tests:

| Function | Example tests | Bug |
|---|---|---|
| CSV encoder | 3, all pass | A field with a `"` in it does not survive a round trip |
| Merging intervals | 3, all pass | Intervals starting at 10 or more sort before those starting at 2 |
| Binary search | 4, all pass | The last element is never checked |

A property test found each bug in a fraction of a second.

## Properties instead of expected outputs

A **property** is a statement that must be true for every valid input. You do not compute the expected output. You check a relation:

| Kind of property | Example |
|---|---|
| **Round trip** | `decode(encode(x))` equals `x`. Serializers, parsers, encryption, compression |
| **Invariant** | Output of `sort` is ordered and has the same elements. Merged intervals do not overlap |
| **Oracle (model)** | The fast function agrees with a slow, obviously correct one |
| **Idempotence** | `normalize(normalize(x))` equals `normalize(x)` |
| **Metamorphic** | Adding an item never lowers the total. Filtering more never returns more rows |
| **Never crashes** | Any input gives a result or a clean validation error, never an exception |

Good properties say what the function is for, not how it works. "Merged intervals are sorted, do not overlap, and cover exactly the same points" says what merging means. It needs no expected output.

## How it works

A property test library has three parts.

**1. Generators** (arbitraries) make random values of a type: integers in a range, strings from an alphabet, arrays of anything, records. You combine them:

```ts
const row = fc.array(fc.string(), { minLength: 1 });          // fast-check
const interval = fc.tuple(fc.integer({ min: 0, max: 30 }), fc.integer({ min: 0, max: 30 }))
  .map(([a, b]) => [Math.min(a, b), Math.max(a, b)]);
```

**2. A runner** generates many inputs (often 100 by default), starting small and growing, and checks the property on each.

**3. A shrinker** takes the first failing input and tries smaller versions of it: shorter arrays, smaller numbers, simpler strings. It keeps any smaller input that still fails, until no smaller one fails. You get the minimal case, not a random 40-element mess.

The script builds all three from scratch in about 40 lines.

## What the script found

**CSV round trip.** The first encoder quotes fields that contain a comma, but not fields that contain a quote:

```
property, seed 42: fails on run 14 with ["\""]
encoded "\"", decoded [""]
```

A row with one field, a single `"`, comes back as an empty field. Because generated sizes start small, the first failure was already tiny. Without growing sizes, the first failure was `[" bba","a"," \",a"]`, and **shrinking took 5 steps** to reach the same `["\""]`. That is the value of shrinking: the case you debug is one character, not three fields.

The fixed encoder (double the quotes, quote fields that contain a quote, a comma or a newline) passes 2,000 runs.

**Merging intervals.** The properties: output sorted, no overlaps, the same points covered.

```
fails on run 33 with [[2,16],[13,30]]
shrunk in 12 steps to [[2,2],[10,10]]  ->  merged [[10,10]]
```

The point 2 disappears. The cause: `[].sort()` without a compare function compares values **as strings**, so `"10,10"` sorts before `"2,2"`. All three example tests used starts below 10. The fix, sorting by start numerically, passes 2,000 runs.

**Binary search, against `Array.includes` as the oracle:**

```
fails on run 79 with [[43],43]  ->  search returns -1
```

`hi` starts at `length - 1` and the loop runs while `lo < hi`, so the last element is never checked. The four example tests never searched for the last element.

The shrinker reported this as already minimal, but `[[0],0]` would be simpler. The shrinker changes one part at a time, and both one-step changes (`[[0],43]` and `[[43],0]`) pass. Real libraries handle this better (fast-check and Hypothesis shrink the values that generated the input, not just the input), but a shrunk case is a local minimum, not always the smallest possible one.

## Seeds: replaying a failure

Generation is random, but from a seeded generator. The script runs the CSV check again with seed 42 and gets the same failure on the same run.

- Libraries print the seed (and a path to the failing case) when a property fails. Paste it back to replay exactly that case.
- Once fixed, **add the shrunk case as a normal example test.** Then the bug can never come back, even if a future random run does not find it.
- In CI, a random seed per run explores new inputs over time. A fixed seed gives the same inputs every time. Many teams use a random seed and log it.

## Using a library

In TypeScript, use **fast-check** (it works with node:test, Vitest and Jest):

```ts
import fc from "fast-check";
test("decode reverses encode", () => {
  fc.assert(fc.property(fc.array(fc.string(), { minLength: 1 }), (row) => {
    assert.deepEqual(decode(encode(row)), row);
  }), { numRuns: 1000 });
});
```

Other languages: Hypothesis (Python), QuickCheck (Haskell, the original), jqwik (Java), proptest (Rust), rapid (Go).

**Stateful (model-based) testing** goes further: generate random sequences of commands (`push`, `pop`, `clear`, or `deposit`, `withdraw`, `transfer`) against the real system and a simple model, and check that they agree after each step. fast-check calls this `fc.commands`. It finds bugs that need a specific order of operations, which example tests rarely try.

## Choosing generators

- **Generate valid inputs** for the function's contract. If the function needs sorted unique numbers, generate those (the script maps random arrays through `Set` and `sort`). Filtering out most generated values wastes runs.
- **Include the nasty values on purpose**: empty strings and arrays, 0, negative numbers, `NaN`, very long strings, Unicode, quotes and separators. The script's CSV alphabet is `a`, `b`, space, comma and quote, so every run is full of edge cases.
- **Keep ranges small enough for collisions.** Integers from 0 to 30 make overlapping intervals common. Integers up to 2³² almost never collide.

## In production

- Property tests sit next to example tests, for logic with a clear rule: parsers, serializers, money and date calculations, permissions, data structures, anything with an inverse.
- A few hundred runs per property in normal CI, more in a nightly job.
- The seed is printed on failure. Every shrunk failure becomes a permanent example test.
- Stateful tests for components with a lot of state: caches, queues, rate limiters, account balances.

## Common mistakes

- Restating the implementation as the property (`expect(price(x)).toBe(x.qty * x.unit * 0.9)`): it repeats the bug instead of catching it.
- Generators that never produce the hard values (only ASCII letters, only positive numbers).
- Filtering away most of the generated inputs instead of building valid ones.
- Ignoring the seed, so a failure cannot be replayed.
- Fixing the bug without adding the shrunk case as an example test.
- Expecting property tests to replace examples. Examples document behavior. Properties search for bugs.

## Advantages and disadvantages

**Advantages**

- Finds the cases nobody thought of, in milliseconds.
- Shrinking gives the minimal failing input, which is often the diagnosis.
- One property replaces many examples, and needs no expected outputs.
- Forces you to say what a function is for.

**Disadvantages**

- Finding a good property is harder than writing an example.
- Random inputs are slower than one example, and a run can miss a bug that a different seed would find.
- Generators for complex domain objects take work.
- A failure needs thinking: is the code wrong, or the property?

## When to use it, and when not

**Use it when**

- There is an inverse (encode and decode, serialize and parse).
- There is a simpler correct version to compare with (an oracle).
- Invariants are easy to state and important (balances never negative, no overlaps, sorted output).
- Inputs come from outside (parsers, validators): a property that it never crashes.

**Avoid it when**

- The rule is just a table of business cases ("gold customers in France get 7%"). Write examples.
- The code is mostly wiring with little logic.
- Each run is slow (real databases, networks). Use few runs, or test the logic separately.

## Interview questions

**What is property-based testing?** Instead of fixed inputs and expected outputs, you state a property that must hold for all valid inputs, such as `decode(encode(x)) == x`. A library generates hundreds of random inputs, and when one fails, shrinks it to the smallest failing case and reports the seed so it can be replayed.

**Why is shrinking important?** The first failing input is usually large and noisy. Shrinking reduces it to a minimal case, which often shows the cause directly. In the script, a three-field row shrank in 5 steps to a single `"`.

**How do you find properties?** Look for inverses (round trips), invariants (sorted, no duplicates, totals preserved), an oracle (a slow, simple version), idempotence, and relations between inputs (adding an item never lowers the total).

## Exercises

1. The CSV generator makes rows of at least one field. What breaks if you allow an empty row, and is that a bug in the encoder or in the property?
2. Write a property for a function `slugify(title)`.

<details><summary>Answers</summary>

1. `encode([])` is `""`, and `decode("")` is `[""]`, a row with one empty field. CSV cannot tell those two rows apart, so the property needs a precondition (rows have at least one field), or the format needs a rule for empty rows.
2. The output contains only `a-z`, `0-9` and `-`, never starts or ends with `-`, never has `--`, and `slugify(slugify(t))` equals `slugify(t)`.
</details>

## Summary

Property tests state a rule for all inputs and let a library search for counterexamples. In the script, three functions passed every hand-written example and each failed a property within 79 runs: a CSV encoder lost a `"`, an interval merger sorted numbers as strings, and a binary search skipped the last element. Shrinking turned a three-field row into a single `"` in 5 steps, and intervals into `[[2,2],[10,10]]` in 12. The same seed replays the same failure. Use round trips, invariants and oracles, generate valid inputs that include the nasty values, print the seed, and keep every shrunk failure as an example test.

## Quiz

1. What is a property?
2. Name four kinds of properties.
3. What does a shrinker do?
4. Why print the seed?
5. What do you do after fixing a bug a property found?

<details><summary>Quiz answers</summary>

1. A statement that must be true for every valid input, checked against many generated inputs.
2. Round trip, invariant, oracle, idempotence (also metamorphic relations and "never crashes").
3. It takes a failing input and searches for smaller inputs that still fail, until none do.
4. So the exact failing run can be replayed and debugged.
5. Add the shrunk case as an example test, so the bug cannot come back.

</details>

## Runnable code

- [code/property.ts](code/property.ts): A small property-testing library (generators, seeded runner, shrinker) that finds bugs in a CSV encoder, an interval merger and a binary search, all of which pass their example tests

---

← [Test Data and Isolation](../08-test-data-and-isolation/) · [Coverage and Mutation Testing](../10-coverage-and-mutation-testing/) →
