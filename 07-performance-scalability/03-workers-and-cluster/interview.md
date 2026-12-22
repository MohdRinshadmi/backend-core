# Worker Threads and Cluster — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. How do you use several cores with Node?
2. What is a worker pool?
3. Do workers share memory?

## Intermediate

4. When is a worker not worth it?
5. What changes when moving from one to several processes?
6. How does cluster distribute connections?

## Advanced

7. How do you protect the pool against overload?
8. Cluster or one process per container?
9. When is SharedArrayBuffer right?

---

## Answer sketches

<details><summary>Show</summary>

**1.** With several processes (cluster, containers) or worker threads.

**2.** A fixed number of workers that take tasks from a queue.

**3.** Not by default. Data is copied, or explicitly shared by `SharedArrayBuffer`.

**4.** For I/O, and for tasks so short that copying costs more than calculating.

**5.** State in memory, number of database connections, scheduled tasks that now run several times, and WebSockets that are spread out.

**6.** On most systems, the primary process accepts them and gives them to the others in turn.

**7.** Limited queue, time limit per task, 503 when full, and separate pools for different kinds of work.

**8.** In Kubernetes, one per container: simpler limits, restarts and metrics. On one large machine without an orchestrator, cluster or PM2.

**9.** For large amounts of data that several threads read or calculate on, if copying dominates. You then take care of synchronisation yourself.

</details>
