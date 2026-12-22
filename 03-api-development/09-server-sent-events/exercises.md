# Server-Sent Events — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Observe

1. Run `code/sse.ts`. Which events are published while nobody is connected, and how do they arrive?
2. Write an event whose text contains a line break.
3. What does the browser do after the server closes the stream?

## B. Build

4. Stream the progress of a job from 0 to 100%, then end properly.
5. Send events only to the right user.
6. Keep only the last 1,000 events. What if the client asks for an older one?
7. In the script, why can no event be lost between replay and live?

## C. Reason

8. It works locally, but in production events arrive in bursts. Why?
9. Which would you choose for: a stock ticker; a drawing app for two; an upload progress bar; a chat with few messages?
10. 20,000 clients each hold an SSE connection. Is that a problem for Node?
