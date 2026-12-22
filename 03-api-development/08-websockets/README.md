# Topic 08 — WebSockets

> One long-lived connection over which client and server can each send messages at any time.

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

- **HTTP** is sending text messages that the other person may only *answer*. They can never write first.
- **WebSocket** is a phone call. After picking up, both can speak whenever they want.

Like a real call: somebody must dial (the HTTP upgrade). You sometimes ask "are you still there?" (ping). If the line drops, you must redial and ask what you missed. And a receptionist can hold only so many calls at once.

## How it works

It starts as an HTTP request, then changes protocol:

```
GET /chat HTTP/1.1                         HTTP/1.1 101 Switching Protocols
Upgrade: websocket                         Upgrade: websocket
Connection: Upgrade                        Connection: Upgrade
Sec-WebSocket-Key: dGhl…                   Sec-WebSocket-Accept: s3pP…
Sec-WebSocket-Version: 13
```

`Accept` is `base64(sha1(key + fixed GUID))`. It proves the server speaks WebSocket; it is not security. After that, both sides exchange small **frames**: text, binary, ping, pong, close. Client frames are masked to protect badly written proxies.

## What HTTP gave you for free

WebSocket is only a pipe. You now have to build:

| Need | Approach |
|---|---|
| Message types | An envelope: `{"type":"msg","id":"…","data":{}}` |
| Detecting dead connections | Ping every 30 s or so; close if no pong |
| Reconnecting | Exponential backoff **with jitter** |
| Catching up | Client sends the last ID it saw; server replays |
| Request and response | Correlation IDs |
| Authentication | See below |
| Slow clients | Watch `bufferedAmount`; drop or disconnect |

## Authentication

Browsers cannot set headers on a WebSocket. Options: an `HttpOnly` cookie, a short-lived single-use ticket in the URL, or a first message carrying the token.

**Check `Origin`.** CORS does not apply to WebSockets. Without this check, any website can open a socket that carries your user's cookies (cross-site WebSocket hijacking).

Access is checked at connection time but may be withdrawn an hour later. Re-check periodically, or push a disconnect.

## Scaling

Users are connected to different servers, so server A cannot reach a user on server B:

```
user 1 ─ server A ─┐
                   ├─ Redis Pub/Sub, NATS or Kafka
user 2 ─ server B ─┘
```

- Connections cost memory and file descriptors. Idle ones are cheap, so tens of thousands per server is realistic. **Fan-out** is the real cost: one message to a 10,000-person room is 10,000 sends.
- **Deploys** disconnect everyone at once. Drain gradually and rely on client jitter, or the reconnection wave will take you down.
- Redis Pub/Sub forgets messages with no listener. Persist anything that matters *before* broadcasting.

## When not to use it

If only the server sends, use SSE (next topic). If updates every 30 seconds are fine, poll. WebSockets suit chat, games, collaborative editing and live cursors.

## In production

- Put limits on message size, messages per second, and connections per user.
- Deploy slowly: close a few hundred connections at a time with code 1001, and let clients return with jitter.
- Watch open connections, send-buffer sizes, reconnect rate and fan-out time. A sudden wave of reconnects is the first sign of trouble.
- Have a fallback. Some company networks block WebSockets, so polling should still give a usable product.

## Common mistakes

- No heartbeat, so dead connections collect for hours.
- Reconnecting at once in a loop, which turns a short failure into a long one.
- Assuming that a sent message was received. `send()` only fills a buffer.
- Broadcasting before saving: a crash leaves a message that some saw and nobody can load again.

## Advantages and disadvantages

**Advantages**

- The server can send at any moment, with very little overhead per message.
- Both directions over one connection, text or binary.

**Disadvantages**

- You must build reconnecting, catching up, authentication and acknowledgement.
- Connections have state, so scaling and deploying are harder.
- HTTP caching, status codes and many tools do not apply.

## When to use it, and when not

**Use it when**

- Chat, multiplayer games, collaborative editing, live cursors.

**Avoid it when**

- Only the server sends: use SSE.
- Updates every 30 seconds are enough: poll.
- Ordinary requests and responses: HTTP.

## Interview questions

**Design a chat system.** Store the message first, then publish to the room's channel; each server delivers to its local sockets; clients fetch missed messages by last seen ID after reconnecting.

**What happens behind a proxy with a 60-second idle timeout?** It drops quiet connections. Heartbeats prevent that.

## Exercises

1. The script closes itself after its checks. Delete everything from `clearInterval(heartbeat)` down, use a fixed port, then connect from the browser console of any website with `new WebSocket("ws://localhost:PORT")`. What happens?
2. Why add jitter to reconnection?

<details><summary>Answers</summary>

1. It is refused: the page's origin is not in `allowedOrigins`. Add it to the set and it connects.
2. Without it, every client retries at the same moment and repeats the overload.
</details>

## Summary

A WebSocket starts as an HTTP request and becomes a two-way channel for messages. It is only a pipe: add message types, heartbeats, reconnection with jitter, and catch-up by ID. Check `Origin`, because CORS does not protect it. To scale, broadcast between servers with something like Redis.

## Quiz

1. Which status completes the handshake?
2. Does CORS protect WebSockets?
3. What are ping and pong for?
4. Why add jitter to reconnecting?
5. How do messages reach users on other servers?

<details><summary>Quiz answers</summary>

1. 101 Switching Protocols.
2. No. The server must check `Origin`.
3. Detecting dead connections and keeping idle ones open.
4. So that all clients do not return at the same moment.
5. Through a shared channel such as Redis Pub/Sub.

</details>

## Runnable code

- [code/ws-server.ts](code/ws-server.ts): A WebSocket server from scratch: handshake, frames, broadcast, slow-client protection and an origin check

---

← [gRPC](../07-grpc/) · [Server-Sent Events](../09-server-sent-events/) →
