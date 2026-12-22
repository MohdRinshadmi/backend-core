# Keep-Alive — Exercises

Do them in order. Try each one before opening [solutions.md](solutions.md).

## A. Observe

1. Run `curl -v URL URL` and find the line that proves reuse.
2. Run the benchmark. How many connections does each version open?
3. Add `Connection: close` to the server's response. What does the client agent do?

## B. Build

4. Set `maxSockets: 10` in the benchmark and send all 300 requests with `Promise.all`. How many connections?
5. Remove `res.resume()`. What happens?
6. Log `server.getConnections` every second in a running server.
7. Reproduce the idle race: `keepAliveTimeout = 100` on the server and a client that sends one request about every 100 ms.

## C. Reason

8. You scale from 2 to 6 pods and the new ones are idle. Why?
9. Why do browsers open about six connections per host on HTTP/1.1, but one on HTTP/2?
10. Your service calls an API 200 times a second, and each call takes 100 ms. How many sockets do you need?
