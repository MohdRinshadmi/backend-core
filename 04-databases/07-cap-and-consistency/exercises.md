# CAP and Consistency Models — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/quorum.ts`. Which settings show stale reads, and which do not?
2. Why are four nodes no better than three?
3. A shop shows "3 left", but checkout says "sold out". Is that a consistency bug?

## B. Build

4. In the script, what does the CP store do on the minority side of a partition, and what does the AP store do?
5. Add read repair: when a read finds an old copy, update it.
6. Extend the G-counter so that it can also decrease.
7. Merge two shopping carts from two devices without losing items.

## C. Reason

8. Choose a guarantee for: username registration, view count, bank transfer, "last seen".
9. Your service runs in Mumbai and Frankfurt. Why not write synchronously to both?
10. A cache in front of a strongly consistent database: is the whole still strongly consistent?
