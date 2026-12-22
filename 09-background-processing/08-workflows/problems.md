# Workflows — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. An engine on Postgres
Port the engine to Postgres with leases and several workers. Make sure that the same workflow never runs in two workers at the same time.

## 2. Parallel steps
`ctx.all([step1, step2, step3])`: run steps at the same time. What does position mean now, and how do you keep the replay deterministic?

**Hint:** positions are given when a step is *called*, not when it is finished.

## 3. The trip as a workflow
Rebuild the saga from Module 06, Topic 09 with your engine, as a `try/catch` with compensation. Kill it at every point. Compare the code of both.

## 4. Changing running processes
5,000 workflows sleep. You have to insert, remove and rename a step. Write the plan and a test that replays old histories against the new code.
