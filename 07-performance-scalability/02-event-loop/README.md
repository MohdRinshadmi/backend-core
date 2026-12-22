# Topic 02 — The Event Loop

> Node runs your JavaScript on one thread. While one piece of code is calculating, everyone else waits.

### 📂 Files in this folder

| File | Purpose |
|------|---------|
| **README.md** (this) | The lesson |
| [notes.md](notes.md) | Condensed study notes |
| [cheatsheet.md](cheatsheet.md) | Quick reference |
| [exercises.md](exercises.md) | 10 practice exercises |
| [solutions.md](solutions.md) | Worked solutions |
| [problems.md](problems.md) | Challenge problems |
| [interview.md](interview.md) | 9 interview questions with answers |
| [resources.md](resources.md) | Specs, docs, tools |
| [code/](code/) | Runnable, self-checking examples |

---

## Real-world analogy

A **waiter with many tables**.

One waiter can serve twenty tables, because most of the time the guests are reading, waiting or eating. They take an order, hand it to the kitchen, and go to the next table (**asynchronous I/O**).

But if a guest asks the waiter to add up a bill of 400 items by hand, all twenty tables wait (**blocking**).

Ways out: a shorter bill, let the cash desk do it (**another thread**), or add up ten items, go round the tables, and then continue (**in portions**).

The kitchen has four cooks (**thread pool**). With five large orders, the fifth waits.

## The model

```
            ┌─► timers        setTimeout, setInterval
            │   poll          network, files: most callbacks run here
            │   check         setImmediate
            └── close         socket.on("close")
after every callback:  process.nextTick queue, then promise queue (microtasks)
```

Waiting is free: a thousand open queries need no thread of yours. The kernel reports when something has arrived, and the loop calls your function. **Calculating** is what costs, because nothing else runs meanwhile.

`await` does not create a thread. It only means: "continue here later, and let others go first".

## Blocking

| Code | Time, roughly | Meanwhile |
|---|---|---|
| `JSON.parse` of 50 MB | some 100 ms | Nobody is answered |
| `crypto.pbkdf2Sync`, `scryptSync` | 50–100 ms | Nobody |
| Nested loops over 10,000 × 10,000 | 100 ms and more | Nobody |
| `fs.readFileSync` of a large file | 10 ms and more | Nobody |
| Regular expression with backtracking | seconds to years | Nobody |

With 100 requests/s and one blocking for 200 ms, about 20 other requests wait. You see it as a p99 that nobody can explain, and health checks may fail.

## Measuring

```ts
import { monitorEventLoopDelay, performance } from "node:perf_hooks";
const delay = monitorEventLoopDelay({ resolution: 10 }); delay.enable();
setInterval(() => { metrics.gauge("loop_p99_ms", delay.percentile(99) / 1e6); delay.reset(); }, 10_000);

performance.eventLoopUtilization();   // share of time in which the loop was busy: 0 to 1
```

**Event loop utilisation** is a better sign than CPU usage for when a Node process is full.

## Four ways out

1. **Do not do it.** Paginate, filter in SQL, smaller JSON.
2. **The asynchronous version**: `crypto.scrypt` instead of `scryptSync`. It runs in the thread pool of libuv.
3. **In portions**: calculate for 10 ms, then `await setImmediate()`, and let others go first.
4. **Another thread or process**: Topic 03.

```ts
import { setImmediate as breathe } from "node:timers/promises";
for (let i = 0; i < rows.length; i++) {
  work(rows[i]);
  if (i % 1000 === 999) await breathe();
}
```

`await Promise.resolve()` does **not** help here. Microtasks run *before* the loop goes on, so nobody else gets a turn.

## The thread pool

File access, `dns.lookup`, zlib and asynchronous crypto use a pool of **four** threads (`UV_THREADPOOL_SIZE`). Network does not. If five passwords are hashed at once, the fifth waits, and so does anyone who wants to read a file.

## In production

- Monitor the delay and utilisation of the loop, and raise an alarm, e.g. from p99 over 100 ms.
- Limit inputs: body size, page size, length of strings before a regular expression.
- Run one process per CPU core, or one per container (Topic 03).

## Common mistakes

- `…Sync` functions in a request. At start-up they are fine.
- Believing that `async` makes calculations parallel.
- Recursive `process.nextTick` or endless microtasks: the loop starves.
- `await` in a loop where `Promise.all` would do. And the reverse: `Promise.all` over 10,000 queries at once.

## Advantages and disadvantages

**Advantages**

- Very many connections with little memory.
- No locks and no data races in your JavaScript.

**Disadvantages**

- One slow calculation stops everybody.
- One process uses only one core for JavaScript.

## When to use it, and when not

**Use it when**

- APIs, proxies, real time: lots of waiting, little calculating.

**Avoid it when**

- Image and video processing, machine learning or large calculations on the main thread.

## Interview questions

**How can Node serve thousands of connections with one thread?** Waiting for the network needs no thread. Node is told by the kernel what is ready, and runs only short callbacks.

**setImmediate, setTimeout(0), nextTick?** `nextTick` runs straight after the current code, before promises. `setImmediate` runs in the check phase after the poll phase. `setTimeout(0)` runs at the earliest after 1 ms, in the timer phase.

## Exercises

1. In which order are these printed: `setTimeout(A, 0)`, `Promise.resolve().then(B)`, `process.nextTick(C)`, `console.log(D)`?
2. Why is an endless loop of microtasks worse than one with `setImmediate`?

<details><summary>Answers</summary>

1. D, C, B, A (in a CommonJS module. At the top level of an ES module, which is itself run as a promise, B comes before C).
2. Microtasks must all be done before the loop goes on. Network and timers never get a turn. With `setImmediate` there is one round in between each time.
</details>

## Summary

Node runs JavaScript on one thread, and waiting costs nothing while calculating blocks everybody. Measure the delay and utilisation of the event loop. Avoid large work, use asynchronous functions, divide it into portions with setImmediate, or move it to another thread. Microtasks do not give others a turn.

## Quiz

1. Which thread runs your JavaScript in Node?
2. Does `await` make a calculation run in parallel?
3. Which has priority, promises or timers?
4. How large is libuv's thread pool by default?
5. How do you let others go first during a long loop?

<details><summary>Quiz answers</summary>

1. One main thread, unless you start workers.
2. No. It only lets others go first at that point, if there is something to wait for.
3. Promises. Microtasks run after every callback, before the next phase.
4. Four threads.
5. `await setImmediate()` every few milliseconds.

</details>

## Runnable code

- [code/event-loop.ts](code/event-loop.ts): The order of callbacks, a blocked server measured from outside, work in portions, starving microtasks and the thread pool

---

← [Measuring Performance](../01-measuring-performance/) · [Worker Threads and Cluster](../03-workers-and-cluster/) →
