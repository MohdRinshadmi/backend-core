# Sagas — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a saga?
2. When do you need one?
3. Orchestrated or choreographed?

## Intermediate

4. How do you order the steps?
5. How does a saga survive a crash?
6. What do you do about in-between states?

## Advanced

7. A step ends in a timeout. What now?
8. How do you test sagas?
9. What do tools such as Temporal do for you?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A business process made of local transactions, with compensations for going back.

**2.** When a process changes data in several services or databases.

**3.** With a central control, or by services reacting to each other's events.

**4.** Undoable and risky ones first, then the pivot, then those that can be repeated until they succeed.

**5.** Its state is stored after each step, and actions are idempotent, so it can continue or repeat.

**6.** Intermediate status, reservations, and checking again before important steps.

**7.** The result is unknown. Repeat with the same key or ask for the state. If you go back, compensate this step as well.

**8.** Force a failure and a crash at every step, with repeated and delayed messages, and check that the final state is always complete or undone.

**9.** They store the progress of ordinary code, repeat steps, and handle timers and limits. Idempotent actions and sensible compensations remain your job.

</details>
