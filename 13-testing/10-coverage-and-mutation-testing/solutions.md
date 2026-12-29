# Coverage and Mutation Testing — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** `opts || {}` → `opts && {}`. With `opts` undefined, `undefined && {}` is `undefined`, and destructuring it throws. Suite A calls `price` without options, so the throw fails the test. Every other mutant still returns a number or a boolean, which is all A checks.

**2.** B never calls `canCheckout` with an empty cart, so `return false;` never runs. A calls everything, so every line runs.

**3.** `discount` is only non-zero when `subtotal >= 100`. Then `subtotal - discount` is at least 90 and `subtotal + discount` is more: both are at least 20. When `discount` is 0, the two are the same. No input can tell them apart.

## B. Build

**4.** `assert.equal(m.price(one(10, 3)), 34.99)`. It kills only that mutant: each survivor of B needs its own missing case (a non-member over 100, a subtotal of exactly 100, exactly 20, exactly 50, and so on). That is why suite C has many small tests rather than a few big ones.

**5.** There are 12 number literals in the source (`0`, `0`, `100`, `0.1`, `20`, `5`, `50`, `0`, `4.99`, `100`, `100`, `0`), so 12 new mutants. Suite C kills all 12: its boundary tests sit exactly on 100, 20 and 50, and every exact price check catches a changed rate, fee or rounding factor.

**6.** `if (coupon === "SAVE5" && subtotal >= 20) discount += 5;`. C still passes, since the two conditions agree on every input. The code is simpler, and the mutant is gone.

**7.** Collect the ranges with `count === 0` and print `SOURCE.slice(startOffset, endOffset)`. The script already does this for the "never ran" column.

## C. Reason

**8.** Show the uncovered changed lines on every PR, gate on diff coverage (for example 80% of changed lines), and add a ratchet so the total cannot go down. Use branch coverage. Then add mutation testing on the core logic.

**9.** Use per-test coverage analysis, so each mutant runs only the tests that cover it. Mutate only the files changed in the PR, use incremental mode, and run the full analysis nightly.

**10.** Worth it: pricing, money, permissions and access checks, validation, state machines, anything where a flipped operator costs money or security. Not worth it: generated code, thin controllers and wiring, logging, code about to be deleted.
