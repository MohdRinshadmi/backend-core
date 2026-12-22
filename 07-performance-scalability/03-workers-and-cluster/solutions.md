# Worker Threads and Cluster — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Understand

**1.** Without one, as long as the whole calculation. With one, a small fraction of that.

**2.** It reads, adds and writes. Two workers can read the same value, and one increase is lost. `Atomics.add` does it in one step.

**3.** With a class instance, only its data, without methods. If the function is an own property, `postMessage` throws a `DataCloneError`.

## B. Build

**4.** List of free workers and list of waiting tasks. When a message arrives, resolve the promise and give the worker the next task. The script contains this in about 40 lines.

**5.** Start a timer per task. When it expires, `terminate()`, reject the promise, start a new worker.

**6.** Count the exits per minute, wait longer after each, and stop with an alarm if they come too often.

**7.** Measure `postMessage` with copies and with transfer for 1 kB to 100 MB. The difference matters from about 1 MB.

## C. Reason

**8.** The sessions are in the memory of one process. Move them to Redis or the database.

**9.** Each of the four processes counts for itself. Use a shared counter.

**10.** Workers for the start: less to operate. A service as soon as it needs its own scaling, other machines, or must not endanger the API.
