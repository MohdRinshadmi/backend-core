# WebSockets — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Observe

1. Open DevTools → Network → WS on a chat site. Find the 101 response and a few frames.
2. In `code/ws-server.ts`, how is `Sec-WebSocket-Accept` calculated? Does it provide security?
3. Why does the reader keep a buffer?

## B. Build

4. Add message types: `join`, `say`, `leave`, with rooms.
5. Detect dead clients.
6. Limit each client to 10 messages per second.
7. Let a client catch up after reconnecting.

## C. Reason

8. You deploy and 50,000 clients reconnect in one second. What do you change?
9. A user is removed from a private room while connected. What happens by default?
10. A client on a slow phone receives 1,000 messages a second. What happens to your server?
