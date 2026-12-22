# Worker Threads and Cluster — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Processes multiply the server. Workers relieve it.

## How to decide
waiting → nothing needed · calculating, < 10 ms → leave it · < 1 s and needed for the answer → worker · longer → job

## Moving data
`postMessage(value)` copies · `postMessage(buf, [buf])` transfers · `SharedArrayBuffer` shares

## Size of the pool
For pure calculation, cores − 1. More threads than cores only take turns.

## A full pool
Queue up to a limit, then 503. Better a quick "no" than an answer in 40 seconds.

## What trips people up
- Classes lose their methods when copied. Functions cannot be sent at all.
- An unhandled error in a worker arrives as an `error` event, and ends the worker.
- A module is loaded again in each worker, including its side effects.
- `worker.removeAllListeners()` also removes Node's own `newListener` handler, and the worker then answers once and falls silent. Remove only your own.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
