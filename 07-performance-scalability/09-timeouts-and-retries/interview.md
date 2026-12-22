# Timeouts and Retries — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. Why do you need timeouts?
2. What is exponential backoff?
3. Which errors do you not repeat?

## Intermediate

4. What is the danger in repeating a POST?
5. How do you choose a timeout?
6. What is a deadline compared with a timeout?

## Advanced

7. What is a retry storm, and how do you prevent it?
8. What is a metastable failure?
9. How does hedging work?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Without them, requests wait indefinitely and use up connections and memory.

**2.** The waiting time doubles with each attempt, up to a cap.

**3.** Those that would occur again: wrong input, missing rights, not found.

**4.** It may have taken effect before the answer was lost. Use an idempotency key.

**5.** From measured percentiles, slightly above p99.9, and limited by the deadline of the whole request.

**6.** A fixed moment for the entire process that is passed on, instead of a new duration for each step.

**7.** Repetitions multiply the load across layers during a failure. Repeat in one layer only, budget, breaker, jitter.

**8.** A state that sustains itself through feedback after the cause has gone. You have to reduce the load well below normal.

**9.** After a time such as p95 a second request is sent, and the first answer counts. It shortens the tail if slowness is a matter of chance and not of overload.

</details>
