# Topic 09 — Server-Sent Events

> SSE is an HTTP response that never ends. The server writes small text messages into it whenever something happens.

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

SSE is a **radio station**. You tune in once and it keeps talking. You cannot talk back through the radio, but you can always pick up the phone (an ordinary POST).

It is a radio with a useful extra: if reception drops, your receiver tunes in again by itself and says, "the last thing I heard was item 41", and the station continues from item 42.

## How it works

```
GET /events HTTP/1.1                 HTTP/1.1 200 OK
Accept: text/event-stream            Content-Type: text/event-stream
Last-Event-ID: 41                    Cache-Control: no-cache

                                     id: 42
                                     event: price
                                     data: {"sku":"A1","price":999}
                                                        ← a blank line ends the message
                                     : comment, used as a heartbeat
```

In the browser:

```ts
const es = new EventSource("/events");
es.addEventListener("price", (e) => console.log(JSON.parse(e.data)));
```

**Reconnection is built in.** If the connection drops, the browser reconnects and sends the last `id` it saw in `Last-Event-ID`. The server resumes from there. `retry: 5000` sets the delay.

## Which real-time option?

| | Polling | Long polling | SSE | WebSocket |
|---|---|---|---|---|
| Direction | Pull | Server to client | Server to client | Both |
| Protocol | HTTP | HTTP | HTTP | Its own, after upgrade |
| Auto-reconnect and resume | n/a | Do it yourself | **Built in** | Do it yourself |
| Binary | yes | yes | No, text | yes |
| Effort | Lowest | Medium | Low | Highest |

Notifications, dashboards, progress bars, live scores and streamed AI responses are all one-way. SSE is enough, and ordinary POST requests cover the other direction.

## In production

- **Buffering proxies break it.** Nginx collects output by default. Send `X-Accel-Buffering: no` or set `proxy_buffering off`. Compression must flush after each event.
- Send a comment every 15–30 seconds so idle connections survive.
- On HTTP/1.1, browsers allow about six connections per host, **shared between tabs**. Seven tabs with SSE will hang. Serve it over HTTP/2.
- `EventSource` cannot send custom headers. Use cookies, or read the stream with `fetch`.
- Resuming needs storage: a Redis Stream or a table of recent events keyed by ID.

## Common mistakes

- Newlines inside `data:`. Each line needs its own `data:` prefix. JSON on one line avoids the issue.
- Not cleaning up on `res.on("close")`, which leaks a listener per visitor.

## Advantages and disadvantages

**Advantages**

- Plain HTTP: cookies, proxies, logging and HTTP/2 all work.
- The browser reconnects and resumes automatically.
- Very little code on both sides.

**Disadvantages**

- One direction only, and text only.
- `EventSource` cannot send custom headers.
- About six connections per host on HTTP/1.1, shared by all tabs.

## When to use it, and when not

**Use it when**

- Notifications, live dashboards, progress, scores, streamed AI answers.

**Avoid it when**

- Frequent messages from the client, or binary data: WebSockets.
- Updates that may be a minute old: polling.

## Interview questions

**Why might you prefer SSE to WebSockets?** It is plain HTTP, so auth, logging, proxies and HTTP/2 all work, and reconnection is free.

**How do you guarantee no event is missed?** IDs, a stored log, and replay from `Last-Event-ID`. The client should also ignore duplicates.

## Exercises

1. Run the code and find where missed events are replayed.
2. The requested event has already been trimmed from the log. What should the server do?

<details><summary>Answers</summary>

1. The `events.filter(...)` line.
2. Send a special `reset` event that tells the client to reload the full state.
</details>

## Summary

SSE is a response that stays open while the server writes small text events. The browser reconnects by itself and sends `Last-Event-ID`, so the server can replay what was missed. Disable proxy buffering, send a comment as a heartbeat, use HTTP/2, and clean up when the client leaves.

## Quiz

1. Which content type does SSE use?
2. What ends an event?
3. Which header enables resuming?
4. Can the client send data over the stream?
5. Why send comment lines?

<details><summary>Quiz answers</summary>

1. `text/event-stream`.
2. A blank line.
3. `Last-Event-ID`.
4. No. It uses ordinary requests.
5. To keep idle connections from being closed.

</details>

## Runnable code

- [code/sse.ts](code/sse.ts): A stream that survives a disconnect: missed events are replayed using Last-Event-ID

---

← [WebSockets](../08-websockets/) · [Webhooks](../10-webhooks/) →
