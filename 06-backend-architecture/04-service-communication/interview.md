# Service Communication and API Gateways — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. Which ways can services communicate?
2. What is an API gateway?
3. Why does each call need a timeout?

## Intermediate

4. What is service discovery?
5. How do you reduce coupling between services?
6. What do you do if a dependency fails?

## Advanced

7. How do you pass a deadline through several services?
8. What does a service mesh add, and what does it cost?
9. How do you keep tail latency low with many parallel calls?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Synchronously by HTTP or gRPC, and asynchronously by queues and events.

**2.** A single entrance that routes requests and takes care of common tasks such as TLS, identity and rate limits.

**3.** Otherwise a hanging service blocks connections and memory in all its callers.

**4.** Finding the current, healthy addresses of a service by its name.

**5.** Events instead of calls, own copies of needed data, stable contracts, and no shared databases.

**6.** If essential, a quick and clear error. Otherwise a fallback: leave it out, show an old value, or do it later.

**7.** As an absolute time or remaining duration in a header. Each service reduces its own timeouts and gives up early when nothing is left.

**8.** Encryption, retries, metrics and routing without changes to the code. It costs extra processes, some latency and a lot of knowledge.

**9.** Fewer calls, copies and caches, strict timeouts with fallbacks, and hedged requests for calls that can be repeated safely.

</details>
