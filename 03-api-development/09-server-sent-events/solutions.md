# Server-Sent Events — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Observe

**1.** `c` and `d`. The client reconnects with `Last-Event-ID: 2`, and the server replays everything newer.

**2.** Two `data:` lines. The browser joins them with a newline. Or send JSON, which has no raw line breaks.

**3.** It waits for the `retry` time and connects again.

## B. Build

**4.** Send `event: done` at the end, and have the client call `es.close()`. Otherwise it reconnects and starts again.

**5.** Authenticate by cookie at the start, then subscribe to that user's channel only. End the stream when the session ends.

**6.** Send a special `reset` event. The client then reloads the whole state by an ordinary request and continues from there.

**7.** Replay and `listeners.add` run in the same synchronous block, so nothing can be published in between. With a database in the middle you must subscribe first, then replay, then remove duplicates.

## C. Reason

**8.** A proxy buffers the response. Turn buffering off for this route, and check compression.

**9.** SSE; WebSocket; SSE, or the upload's own progress events; either, as SSE plus POST works well.

**10.** Idle connections are cheap. Watch file descriptor limits, memory per connection, and the cost of sending one event to everyone.
