# WebSockets — Interview Q&A

Answer aloud before opening the sketches.

## Basic

1. What is a WebSocket?
2. How does it differ from HTTP?
3. When would you use it?

## Intermediate

4. How do you authenticate a WebSocket?
5. WebSockets or SSE?
6. How do you handle lost connections?

## Advanced

7. How do you scale to a million connections?
8. What is cross-site WebSocket hijacking?
9. How do you guarantee message delivery?

---

## Answer sketches

<details><summary>Show</summary>

**1.** A long-lived, two-way connection between client and server, opened by an HTTP upgrade.

**2.** Either side can send at any time, rather than only answering requests.

**3.** For frequent messages in both directions, such as chat or games.

**4.** A cookie with an `Origin` check, a one-time ticket, or a token in the first message.

**5.** SSE for one-way updates: simpler, and it reconnects by itself. WebSockets for two-way communication.

**6.** Heartbeats to notice, backoff with jitter to reconnect, and IDs to fetch what was missed.

**7.** Many servers, a shared message layer, rooms spread over channels, limited fan-out, gradual deploys, and little memory per connection.

**8.** Another website opens a socket with the user's cookies. Checking `Origin` or using tickets stops it.

**9.** Store first, assign ordered IDs, have clients acknowledge or state their last ID, resend, and remove duplicates on the client.

</details>
