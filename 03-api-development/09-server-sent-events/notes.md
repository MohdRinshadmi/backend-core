# Server-Sent Events — Notes

Condensed study notes. The full lesson is in [README.md](README.md).

## Core idea
One long HTTP response, made of small text events.

## Format
```
id: 42
event: price
data: {"sku":"A1","price":999}
retry: 5000
                       ← the blank line sends the event
: a comment, ignored
```

## Reliable delivery
store event with ID → send it → on reconnect read `Last-Event-ID` → replay newer ones → continue live

## Checklist for production
`Cache-Control: no-cache` · no proxy buffering · heartbeat every 15–30 s · HTTP/2 · remove the listener on close · authentication by cookie

## Stopping
A `204` response tells `EventSource` to stop reconnecting. On the client: `es.close()`.

## What trips people up
- Nothing arrives until the end: a proxy or compressor is buffering.
- The seventh tab hangs: HTTP/1.1 connection limit.
- A gap between replay and live: subscribe and replay without missing events in between.

## See also

[cheatsheet.md](cheatsheet.md) · [exercises.md](exercises.md) · [interview.md](interview.md) · [resources.md](resources.md) · [code/](code/)
