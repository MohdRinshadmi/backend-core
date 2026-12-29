# Property-Based Testing — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is property-based testing?
2. What is shrinking?
3. Give three kinds of properties.

## Intermediate

4. How do property tests and example tests work together?
5. How do you make a property-test failure reproducible?
6. What makes a good generator?

## Advanced

7. What is stateful or model-based property testing?
8. When are property tests a poor fit?
9. Your property is hard to state without repeating the implementation. What do you do?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Stating a rule that must hold for all valid inputs, and letting a library generate many inputs to find one that breaks it.

**2.** Reducing a failing input to a smaller one that still fails, repeatedly, so the reported case is minimal and easy to debug.

**3.** Round trip (`decode(encode(x)) == x`), invariants (sorted, no overlaps), oracle (agrees with a simple version), idempotence, metamorphic relations.

**4.** Examples document specific behavior and business cases. Properties search for unexpected inputs. Each shrunk property failure becomes a new example test.

**5.** Seeded generation: the library prints the seed and path on failure, and you pass them back to replay. Then the shrunk case becomes an example test.

**6.** It produces only valid inputs for the contract, includes edge cases (empty, zero, negative, Unicode, separators), keeps ranges small enough for collisions, and builds valid values instead of filtering.

**7.** Generating random sequences of operations against the real system and a simple model, checking they agree after each step. It finds bugs that need a particular order of operations.

**8.** Business rules that are just a table of cases, code that is mostly wiring, and slow tests where each run hits real infrastructure.

**9.** Look for relations instead of outputs: inverses, invariants, comparisons between related inputs (metamorphic), or an independent simple oracle. If none exist, write examples.

</details>
