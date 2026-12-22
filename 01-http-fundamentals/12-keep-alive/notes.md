# Keep-Alive — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
Setup costs round trips. Pay once, use many times.

## Numbers (100 ms round trip, TLS 1.3)
| | First request | Next |
|---|---|---|
| New connection each time | 300 ms | 300 ms |
| Keep-alive | 300 ms | 100 ms |

## The timeout rule
```
client idle < proxy idle < app server idle
```
The side that sends requests must be the one to close. Otherwise a request can meet a closing connection, giving `ECONNRESET` or a 502.

## In Node
- The global agent and `fetch` already reuse connections.
- `server.keepAliveTimeout` defaults to 5 s, shorter than most load balancers.
- `maxSockets` is per host. Waiting requests queue.

## What trips people up
- Unread response bodies hold the socket.
- A new `Agent` for each request removes the benefit.
- Reused connections ignore DNS changes.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
