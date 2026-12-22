# Workflows — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** At "done, not saved" for each of the three steps with an outside call. There the effect has happened, but the engine does not know. The key catches the second call.

**2.** The wake-up time was stored as the result of a step. The replay reads it instead of calculating it anew.

**3.** Part 2 arrives twice, so the counter is at 3 after parts 1, 2 and 2. Part 3 is still missing.

## B. Build

**4.** `random: () => step("random", () => Math.random())`, and the same for `now`. The first result is stored and returned each time.

**5.** A column `attempts` in `steps`, and a wake-up time for the pause. After the third time the workflow becomes `failed`, and its state stays visible.

**6.** A table `signals (workflow, name, data)`. `waitFor` is a step if the signal is there, otherwise `throw new Sleeping()`. `signal` inserts the row and wakes up the workflow. Add a time limit.

**7.** `const v = ctx.step("version", () => 2)` does not work for those already running, as it would be a new step. So use a column `version` in `workflows`, written at the start.

## C. Reason

**8.** For a photo album, continue and report: "299 of 300". For invoices of a month, stop. It must be decided before the first case.

**9.** Two steps are one job that adds the next. Temporal is worth it with many steps, long waits or several services.

**10.** A shared place for the state: a row per order with step, time and last error. Or an engine that has this anyway.
