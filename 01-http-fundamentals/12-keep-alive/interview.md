# Keep-Alive — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is HTTP keep-alive?
2. Why does it improve performance?
3. How do you turn it off?

## Intermediate

4. How does a server know one request has ended and another begins?
5. What is a connection pool?
6. HTTP keep-alive or TCP keep-alive?

## Advanced

7. You see 0.1% random 502s behind a load balancer. What do you suspect?
8. How does HTTP/2 change connection use?
9. What problems do very long-lived connections cause?

---

## Answer sketches

<details><summary>Show</summary>

**1.** Keeping the TCP connection open after a response so later requests can use it.

**2.** It avoids repeating the TCP and TLS handshakes.

**3.** Send `Connection: close`.

**4.** From `Content-Length` or chunked encoding. Without clear framing, reuse is impossible.

**5.** A set of open connections lent to requests and returned afterwards, with a maximum size.

**6.** HTTP: reuse for several requests. TCP: occasional probes to check the peer is alive.

**7.** The app's idle timeout is shorter than the balancer's, so it sometimes closes a connection just as a request arrives.

**8.** One connection carries many concurrent streams. A lost packet still delays all of them, because TCP delivers in order. HTTP/3 removes that.

**9.** Uneven load after scaling, outdated DNS, and slow deploys. Limit their age.

</details>
