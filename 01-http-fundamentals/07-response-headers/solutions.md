# Response Headers — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not only the answer.

## A. Explore

**1.** Open-ended. Large sites usually send HSTS. A strict CSP is much rarer. securityheaders.com gives a quick comparison.

**2.** How many seconds a shared cache has held it, so you know it came from a cache.

**3.** In the request's Timing tab, under "Server Timing".

## B. Build

**4.** A truncated body, if the client simply stops after the stated number of bytes. A strict client, such as Node's, reports a protocol error instead. The script shows both.

**5.** `res.writeHead(200, { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="report.csv"' })`.

**6.** `filename*=UTF-8''${encodeURIComponent(name)}`, with a plain ASCII `filename=` as a fallback. `encodeURIComponent` leaves `'()*` as they are, so escape those too for full correctness.

**7.** Call `res.setHeader` for each one before `next()`, so individual handlers can still override them.

**8.** `res.setHeader("Server-Timing", "db;dur=12.5, total;dur=20.1")`, set before the body is sent.

## C. Reason

**9.** A cache could store the response for site A and give it to site B, whose browser would then block it.

**10.** Destroy the socket. With chunked encoding the final chunk is missing, so the client reports an incomplete response.

**11.** Attackers try their exploits regardless. Updating the software is what helps.
