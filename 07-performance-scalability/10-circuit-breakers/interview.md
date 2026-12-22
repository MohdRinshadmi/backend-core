# Circuit Breakers and Bulkheads — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What does a circuit breaker do?
2. Name the three states.
3. What is a fallback?

## Intermediate

4. Which errors should count?
5. What is a bulkhead?
6. How do breaker and retry work together?

## Advanced

7. How do you find good settings?
8. What speaks against circuit breakers?
9. In your code or in the service mesh?

---

## Answer sketches

<details><summary>Show</summary>

**1.** It interrupts calls to a service that keeps failing, and tries again later.

**2.** Closed, open, half-open.

**3.** A substitute answer if the real one is not available.

**4.** Timeouts, connection errors and 5xx, and perhaps very slow answers. No 4xx.

**5.** A limit on simultaneous calls per dependency, so that a failure stays within its compartment.

**6.** The retry is inside, and the breaker sees the final result. With an open breaker, nothing is repeated.

**7.** From measured error rates and durations in normal operation, with a minimum number, first in observation mode, then by trial with faults caused on purpose.

**8.** They add another state and a sudden change from all to nothing. Some, including parts of AWS, prefer retry budgets and limits on concurrency, which react gradually.

**9.** Mesh: uniform and for every language. Code: knows the meaning of errors, and can offer a fallback. Often both, with clearly divided tasks.

</details>
