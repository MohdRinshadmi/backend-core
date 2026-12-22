# Server-Sent Events — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What are server-sent events?
2. SSE or WebSocket?
3. What happens when the connection drops?

## Intermediate

4. How do you make sure no event is missed?
5. Why might events arrive late in production?
6. How do you authenticate?

## Advanced

7. How do you scale SSE over several servers?
8. What is the race between replay and live events?
9. Why has SSE become popular again?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A standard for servers to push text events to browsers over one HTTP response.

**2.** SSE is one-way and simpler. WebSocket is two-way and more work.

**3.** The browser reconnects and reports the last event ID.

**4.** Store events with increasing IDs and replay everything after `Last-Event-ID`.

**5.** Buffering in a proxy or compressor.

**6.** With cookies. For a bearer header, read the stream with `fetch`.

**7.** Any server can hold a client. Events travel through a shared log, such as Redis Streams or Kafka, and each server delivers to its own clients.

**8.** An event published after reading history and before subscribing is lost. Subscribe first, replay, then skip duplicates.

**9.** HTTP/2 removed the connection limit, and streamed AI responses are exactly this: one-way text over HTTP.

</details>
