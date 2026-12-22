# Keep-Alive — Challenge Problems

Harder and open-ended. There are hints but no full solutions.

## 1. Your own connection pool
Build a tiny HTTP/1.1 client on `net.Socket` that reuses connections. It must find the end of each body, for both `Content-Length` and chunked, before reusing a socket.

## 2. Simulate distance
Put a TCP proxy that adds 50 ms each way between client and server. Run the benchmark again and compare with your calculation.

**Hint:** `net.createServer` and `setTimeout` around every chunk, keeping the order.

## 3. Graceful shutdown
On SIGTERM, finish active requests, close idle connections, and send `Connection: close` on the remaining responses.

**Hint:** `server.close()` together with `server.closeIdleConnections()`.

## 4. HTTP/2 comparison
Fetch 100 small files over HTTP/1.1 with six connections, and over HTTP/2 with one. Test with 0 ms and 50 ms of added delay.
