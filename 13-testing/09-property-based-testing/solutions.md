# Property-Based Testing — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Sizes grow with the run number. Early runs generate short rows of short strings, so the first one that fails is already tiny. With size fixed at the maximum from the start, the first failure is a big row, and the shrinker has to remove fields and characters to reach `["\""]`.

**2.** All their starts were below 10. String and numeric order agree for single digits, so the bug only shows when one start has two digits and another has one.

**3.** It changes one part of the pair at a time. `[[0],43]` and `[[43],0]` both pass (the target is not in the array), so neither is kept, and the search stops. Shrinking finds a local minimum.

## B. Build

**4.** It passes (200,000 random cases, no failure). The buggy output is already in string order, and each interval starts after the previous one ends, so a second pass sorts it the same way and merges nothing, even though points were lost in the first pass. Idempotence is a weak property here. "The same points are covered" is what catches the bug.

**5.** The fixed encoder quotes fields with a newline, and the decoder keeps everything inside quotes, so the round trip still works for one line. A real CSV reader that splits the file into lines first would break: that is a property worth adding at the file level.

**6.** Add candidates where both parts shrink, `a.shrink(x).flatMap((x2) => b.shrink(y).map((y2) => [x2, y2]))`. Then `[[0],0]` is among the candidates and fails, so the case shrinks to `[[0],0]`.

**7.** `test("csv round trip", () => fc.assert(fc.property(fc.array(fc.string(), { minLength: 1 }), (row) => assert.deepEqual(decode(encode(row)), row))))`.

## C. Reason

**8.** It restates the implementation. If the implementation is wrong in the same way, the property agrees with it. State relations instead: the total never decreases when an item is added, doubling all quantities doubles the subtotal, the order of items does not matter.

**9.** Take the seed (and path) from the CI log and replay it locally. Fix the bug, then add the shrunk case as an example test. If the seed was not printed, fix that first.

**10.** Parsers and serializers, input validation, money and tax calculations, date and time-zone logic, permission checks, pagination and cursors, data structures (caches, queues, rate limiters), and anything with an inverse.
