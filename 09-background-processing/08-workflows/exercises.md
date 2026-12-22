# Workflows — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Understand

1. Run `code/durable.ts`. At which crash points are there 4 calls, and why only there?
2. Why do three days stay three days, even if the process dies during "three days saved"?
3. Why does the counter create the zip too early?

## B. Build

4. Add `ctx.random()` and `ctx.now()` to the engine, so that both survive a replay.
5. Extend the engine: an error in a step is tried again three times, with stored attempts.
6. Add `ctx.waitFor("approval")`, which sleeps until somebody calls `engine.signal(id, "approval", data)`.
7. Let a workflow store its version on starting, and insert the fraud check only for version 2.

## C. Reason

8. An album has 300 photos, and one is damaged. Compare "stop everything" and "continue without it".
9. Your colleague wants Temporal for "create invoice, then send mail". What do you say?
10. A saga with five steps runs as five jobs that add each other. Support asks: "Where does order 42 stand?" What is missing?
