# Priorities and Fairness — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a priority queue?
2. What does concurrency of a worker mean?
3. Why does one use several queues?

## Intermediate

4. What is starvation, and what helps?
5. How do you separate long and short jobs?
6. How do you choose the concurrency?

## Advanced

7. How do you make a queue fair for many customers?
8. How do you keep to the rate limit of a partner across many workers?
9. How do you organise priorities in a large company?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A queue in which not the oldest but the most important job goes next.

**2.** How many jobs one worker process works on at the same time.

**3.** So that different jobs do not hold each other up, with workers, limits and alarms of their own.

**4.** Unimportant work never gets its turn. Ageing, weights, or reserved workers.

**5.** Pools of their own. The long one may help with short jobs, but not the other way round.

**6.** By the limiting resource: connections, cores, memory, or the limit of the partner. Then measure until throughput no longer rises.

**7.** Serve customers in turn, optionally by weight or time used, or limit them and move bulk work to a separate lane. Measure per customer.

**8.** A shared token bucket in Redis. If it is empty, the job is put back for later without counting an attempt.

**9.** Queues with a promised waiting time instead of numbers, a condition for admission such as a maximum duration, and an alarm per promise.

</details>
