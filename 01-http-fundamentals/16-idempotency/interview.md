# Idempotency — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What does idempotent mean?
2. Which HTTP methods are idempotent?
3. Why does it matter?

## Intermediate

4. How does an idempotency key work?
5. Two identical requests arrive at the same moment. What happens?
6. At-least-once or exactly-once delivery?

## Advanced

7. Design a payment endpoint that never charges twice.
8. Should error responses be stored?
9. Where is exactly-once actually possible?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Doing it several times has the same effect as doing it once.

**2.** GET, HEAD, OPTIONS, PUT and DELETE. Not POST or PATCH.

**3.** Networks fail, so clients retry. Retries must not duplicate effects.

**4.** The client sends a unique key per intention. The server claims it atomically, processes once, and returns the stored response to repeats.

**5.** A unique constraint lets one win. The other sees "in progress" and receives 409, or waits.

**6.** Real systems deliver at least once. Idempotent consumers make the result the same as exactly once.

**7.** Key per intention, atomic claim, response stored with the business change, the same key passed to the provider, recovery for unfinished claims, and reconciliation.

**8.** Store final outcomes, such as "card declined". Do not store failures where nothing happened, such as 503, or the client can never succeed.

**9.** Inside one transactional system, for example when offsets and results commit together. Across an external side effect, you need idempotency.

</details>
