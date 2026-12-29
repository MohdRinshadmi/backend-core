# Property-Based Testing — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/property.ts`. Why is the first CSV failure already minimal, while the run without growing sizes needed 5 shrinking steps?
2. Why did none of the three interval examples catch the sorting bug?
3. Why could the shrinker not get from `[[43],43]` to `[[0],0]`?

## B. Build

4. Add the property "merging is idempotent": `merge(merge(xs))` equals `merge(xs)`. Does the buggy version fail it?
5. Add a newline to the CSV alphabet. Does the fixed encoder still pass? Does the decoder handle it?
6. Make the shrinker for `pair` also try shrinking both parts at once. Does the binary-search case now shrink further?
7. Rewrite the CSV property with fast-check and `node:test`.

## C. Reason

8. A colleague's property is `assert.equal(total(cart), cart.reduce((s, i) => s + i.price * i.qty, 0))`. What is wrong with it?
9. A property fails once in CI and never again locally. What do you do?
10. Which functions in a typical backend are good candidates for property tests?
