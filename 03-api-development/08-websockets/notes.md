# WebSockets — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
HTTP upgrade → a long-lived, two-way stream of messages.

## A frame
`[final? + opcode] [masked? + length] [mask] [data]`. Opcodes: 1 text, 2 binary, 8 close, 9 ping, 10 pong.

## What you must add
envelope with a type · message IDs · heartbeat every 25–30 s · reconnect with backoff and jitter · catch-up from the last ID · backpressure · limits

## Authentication options
1. Cookie + `Origin` check.
2. One-time ticket fetched by HTTP, passed in the URL.
3. Token as the first message, with a short time limit.

## Order for chat messages
store → broadcast → deliver → acknowledge

## What trips people up
- A dead mobile connection looks open for minutes.
- Proxies close idle connections after about 60 s.
- Redis Pub/Sub forgets messages if nobody is listening.
- Permissions checked at connect, never again.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
