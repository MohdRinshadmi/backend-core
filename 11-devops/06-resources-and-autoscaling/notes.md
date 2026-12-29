# Resources and Autoscaling — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Request = reserved (scheduler). Limit = ceiling (kernel). CPU over the limit: throttled. Memory over the limit: killed.

## CPU
quota per 100 ms period, shared by all threads · bursts use it up → p99 jumps at low average · watch throttled periods

## Memory
RSS = heap + ~80 MiB outside · heap limit ≈ 75% of the container limit · request = limit

## HPA
desired = ceil(current × metric / target) · CPU % is relative to the request · scale-down window 300 s · tolerance 10%

## What trips people up
- Average CPU says nothing about throttling.
- OOMKilled (137) leaves no stack trace. A heap limit turns it into a readable crash.
- Wrong requests make the HPA percentage meaningless.
- From spike to ready pod: metrics + HPA + new node + pull + start = minutes.
- `maxReplicas` must fit what the database can take.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
