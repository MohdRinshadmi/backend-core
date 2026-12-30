# ParcelTrack — Interview Guide

> "Design a webhook system" is a popular interview question. You have already built one.

## The project in two minutes

Say it in your own words, with your own numbers:

> "ParcelTrack is a tracking platform with a public API. Shops announce parcels, scanners report events, recipients watch a live page, and the shops get webhooks.
>
> Scans can arrive late, twice and in the wrong order. The status follows the time of the scan, not the time of arrival. I lock the parcel while I write, so that event IDs grow in the order of the commits. Pagination and the live stream both rely on this.
>
> Webhooks are written in the same transaction as the event, and a worker sends them, signed, with retries for about four hours. Then they are kept as dead letters and can be replayed. One slow shop cannot block the others.
>
> The shop chooses the address, so I have to protect my own network. I check the IP address in the connection itself, because a check before it can be tricked through DNS.
>
> One instance holds … open streams with a lag of … ms. I read page 10,000 as fast as page 1, because I use cursors on an index."

## Decisions and trade-offs

| Decision | Instead of | What it costs |
|----------|------------|---------------|
| API keys | OAuth client credentials | A key lives long. In return, a shop needs one header and no library |
| Key lookup in each request | A cache | One query per request. It wins: revoking works at once |
| Server-Sent Events | WebSockets | Only one direction. It wins: plain HTTP, and the browser reconnects by itself |
| Redis only says "news" | Sending the event through Redis | One query more. It wins: order and completeness come from the database |
| Webhooks | Shops ask regularly | You need a worker, retries and SSRF protection. In return, shops learn it within seconds |
| Limits fail open | Refusing requests without Redis | Without Redis there is no protection for a while. But the scans continue |
| Version in the path | A header or a date | URLs change. In return, everybody sees the version, in every log |

## Ten questions

Answer aloud before you open the answers.

**Basic**

1. Why do you hash API keys, but encrypt webhook secrets?
2. Why cursors and not page numbers?
3. What is the difference between SSE and WebSockets?

**Intermediate**

4. How does a token bucket work, and why in Redis?
5. How do you change a public API without breaking clients?
6. Which steps protect you against SSRF?
7. How do you make sure that no webhook is lost?

**Advanced**

8. A shop says: "Yesterday we missed about 200 messages." How do you proceed?
9. After a deployment, the latency of the whole API is ten times higher. The database looks normal. What do you check?
10. You now have 50,000 shops and 5,000 scans per second. What breaks first?

<details><summary>Show</summary>

**1.** I only compare a key, so a hash is enough, and a stolen database is worthless. A fast hash is fine, because the key has 256 random bits and cannot be guessed. The webhook secret is different: I need the original to calculate the signature. So I encrypt it, and the key for this is not in the database.

**2.** With `OFFSET 900000`, the database reads 900,000 rows and throws them away. And if new rows arrive between two pages, everything moves and the client sees rows twice. A cursor says "continue after this row". With an index, each page costs the same. The disadvantage: nobody can jump to page 500.

**3.** SSE is a normal HTTP response that does not end. It goes only from server to client, reconnects by itself, and sends the last ID, so I can continue without a gap. WebSockets go in both directions, but I would have to build reconnection and continuation myself. A tracking page only listens, so SSE is enough.

**4.** The bucket holds a number of tokens, and each request takes one. Tokens come back at a constant rate, up to the maximum. So short bursts are fine, but not a permanent flood. It is in Redis because all instances must share it. Reading and writing must be one step, so I use a Lua script. Otherwise two requests take the same token.

**5.** I add optional fields freely. I never rename, remove or change the meaning within a version. For this there is a new version, and the old one becomes a translation on top of the same logic. Then I announce the end with headers and by email, look in the logs who still uses it, and talk to them. Only then do I turn it off. A new enum value is also a breaking change for some clients.

**6.** Only `https` and port 443. If the host is an IP address, I check it directly. If it is a name, I check the resolved address at the moment of the connection. If I resolve first and connect later, the attacker can change the DNS answer in between. I do not follow redirects, and I never show the body of the answer. In the network, I would also block the worker from reaching internal addresses, as a second layer.

**7.** The delivery is written in the same transaction as the event. So there is no event without a delivery. Then a job is created. If the process dies before that, or if Redis loses its data, a regular check finds pending deliveries without a job. The worker marks a delivery as done only after a `2xx`. So a message can arrive twice, but not zero times. The shop recognises a repetition by the `webhook-id`.

**8.** I look at the deliveries of this shop for yesterday. Are there 200 dead ones? Then the attempts show the reason, for example `timeout` between 14:00 and 19:00, longer than my schedule. I replay them, and tell the shop. Are they `delivered`? Then their server answered `2xx` and lost them afterwards, perhaps because it answers before it stores. The attempts with times are the evidence. Are there no deliveries at all? Then the endpoint was disabled, perhaps after a `410`, or it did not want this event type. In this case, I ask myself why nobody noticed, and add an email when an endpoint is disabled.

**9.** If everything is slow at once in Node, I think of the event loop. I look at its lag. If it is high, something calculates for a long time in the main thread: a large JSON, a regular expression, synchronous crypto, or text for thousands of streams that is created again for each one. A CPU profile shows it. If the lag is normal, I look at what every request waits for: Redis for the limit, or a free database connection. A slow Redis without a short timeout slows down everything. Because it began with the deployment, I first go back to the old version and then search.

**10.** The scans write into one PostgreSQL: event, status and deliveries. At 5,000 per second I would first use larger batches and measure. The events table grows by 400 million rows a day, so it needs partitions by time, and old ones move to cheap storage. The next limit is the queue: with two messages per scan these are 10,000 deliveries per second, so there must be many workers, and several queues by merchant. The live streams scale easily with more instances, but then each instance gets all news. I would split the channels by parcel. The key lookup would get a cache of a few seconds, and I would accept that revoking takes as long.

</details>

## Be ready to show

- The live stream in a terminal, while you restart one instance
- The query plan for a page deep in the list, next to `OFFSET`
- The attempts of a message that failed three times and then arrived
- The list of addresses that your worker refuses, and the test for DNS rebinding

---

← [Rubric](rubric.md) · [Project brief](README.md) →
