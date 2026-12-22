# HTTP Request Lifecycle — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Waterfall printer
Print a text waterfall (DNS, TCP, TLS, wait, download) for any HTTPS URL, as DevTools does.

**Hint:** listen for `lookup`, `connect` and `secureConnect` on the request's socket.

## 2. Onion framework
Extend `compose()` into a small framework: routes with parameters, middleware per route, and an error if `next()` is called twice.

## 3. Deadline propagation
Service A calls B, which calls C. Send the remaining time in a header, and have each service refuse work it cannot finish in time.

**Hint:** send a duration, not a clock time, because clocks differ between machines.

## 4. Break every stage
Cause each of these on purpose and write down the exact client error: wrong hostname, closed port, firewalled address, expired certificate, server that never answers.
