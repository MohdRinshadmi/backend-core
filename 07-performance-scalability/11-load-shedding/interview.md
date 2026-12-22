# Load Shedding and Backpressure — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is load shedding?
2. What is backpressure?
3. 429 or 503?

## Intermediate

4. Why are unlimited queues dangerous?
5. How long should a queue be?
6. How do you recognise overload in a Node service?

## Advanced

7. How does an adaptive concurrency limit work?
8. How do you shed across several services without harm?
9. How do you bring an overloaded system back?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Refusing part of the requests on purpose so that the others are answered well.

**2.** The receiver signals the sender to send more slowly.

**3.** 429: *you* are sending too much. 503: *we* cannot manage any more right now.

**4.** They hide overload, let waiting time and memory grow, and lead to work that nobody wants any more.

**5.** Tolerable waiting time × throughput. Short enough for each accepted request to finish in time.

**6.** Requests in progress, waiting time, delay of the event loop and waiting for the pool.

**7.** It compares present with normal response times, raises the limit slowly and lowers it quickly, like congestion control in TCP.

**8.** Pass on priority and deadline with the request, refuse as early as possible, and decide consistently per user or process, so that nobody breaks off in the middle.

**9.** Cut the load far below capacity, empty the queues, clear retries, and let traffic return step by step with caches warming up.

</details>
