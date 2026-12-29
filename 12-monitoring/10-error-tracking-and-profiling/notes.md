# Error Tracking and Profiling — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Error tracking
event → issue by fingerprint (type + normalized message + in-app frames, no line numbers) · release, environment, hashed user, trace_id · source maps · alerts: new, regressed · sort by users

## CPU
sampling profiler · self vs total time · flame graph: wide plateaus at the top · `--cpu-prof`, DevTools, clinic, continuous profiling

## Event loop
one JS thread · sync work blocks every request · monitorEventLoopDelay, eventLoopUtilization · fix: async APIs, worker_threads, queues, streaming

## Memory
heap after GC rising = leak · unbounded caches, listeners, closures, timers · snapshots and retainers · heap sampling · `--heapsnapshot-near-heap-limit`

## What trips people up
- Grouping by raw message.
- Tracking expected 404s as exceptions.
- No source maps.
- Guessing instead of profiling.
- `--inspect` open to the network.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
