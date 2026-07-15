# HTTP — Solutions

Solutions to [exercises.md](exercises.md). Study the reasoning, not just the code.

## A. Reading the protocol
**1.** In `curl -v`, `>` lines are what curl **sends** (request line + request headers), `<` lines are what it **receives** (status line + response headers), and the body follows a blank line after the `<` headers.

**2.**
```bash
printf 'GET / HTTP/1.1\r\nHost: example.com\r\nConnection: close\r\n\r\n' | nc example.com 80
```
The `Connection: close` tells the server to close after responding so `nc` exits.

**3.** `400 Bad Request`. HTTP/1.1 **requires** a `Host` header because one IP can host many virtual sites — the server must know which one you want.

**4.** `text/plain; charset=utf-8`. The body is a plain zen sentence, so the type matches.

**5.** Usually HTTP/2 (`HTTP/2 200`). Google also serves HTTP/3 to supporting clients.

## B. Building a server
**6–9.**
```ts
import http from "node:http";
http.createServer((req, res) => {
  if (req.method === "GET" && req.url === "/ping")
    return res.writeHead(200, {"Content-Type":"application/json"}).end('{"pong":true}');
  if (req.method === "GET" && req.url === "/whoami")
    return res.writeHead(200).end(req.headers["user-agent"] ?? "unknown");
  if (req.method === "POST" && req.url === "/echo") {
    let b=""; req.on("data",c=>b+=c); req.on("end",()=>res.writeHead(200).end(b)); return;
  }
  res.writeHead(404, {"Content-Type":"application/json"}).end('{"error":"Not Found"}');
}).listen(3000);
```

**10.**
```ts
const url = new URL(req.url!, "http://x");
const fmt = url.searchParams.get("format") ?? "json";
if (fmt === "text") res.writeHead(200, {"Content-Type":"text/plain"}).end("hello");
else res.writeHead(200, {"Content-Type":"application/json"}).end('{"msg":"hello"}');
```

**11.**
```ts
if (req.url === "/slow") setTimeout(() => res.writeHead(200).end("done"), 3000);
```

**13.**
```ts
res.writeHead(200, {"Content-Type":"text/plain"});
let n=0;
const t=setInterval(()=>{ res.write(`chunk ${++n}\n`); if(n===3){clearInterval(t); res.end();} },1000);
```

**14.**
```ts
let b="", size=0;
req.on("data",c=>{ size+=c.length;
  if(size>1024){ res.writeHead(413).end("Payload Too Large"); req.destroy(); }
  else b+=c;
});
req.on("end",()=>{ if(!res.writableEnded) res.writeHead(200).end(b); });
```

**15.**
```ts
const start = process.hrtime.bigint();
res.on("finish", () => {
  const ms = Number(process.hrtime.bigint() - start) / 1e6;
  console.log(`${req.method} ${req.url} -> ${res.statusCode} (${ms.toFixed(1)}ms)`);
});
```

## C. Status & methods
**16.** Created → `201`; missing → `404`; wrong method → `405`; crash → `500`.

**17.**
```ts
if (req.url === "/old") res.writeHead(301, { Location: "/new" }).end();
```
`curl -L http://localhost:3000/old` follows to `/new`.

**18.** `res.writeHead(405, { "Allow": "GET, POST" }).end();`

**19.** `res.writeHead(204, { "Allow": "GET, POST, OPTIONS" }).end();`

**20.** `res.writeHead(204).end();` — 204 means "success, no body"; the body must be empty.

## D. Headers & content
**21.** `res.writeHead(200, { "X-Trace-Id": req.headers["x-trace-id"] ?? "none" }).end();`

**22.** `res.writeHead(200, { "Cache-Control": "max-age=60" });` — within 60s the browser serves from memory/disk cache without a network request.

**24.**
```ts
res.writeHead(200, { "Set-Cookie": "sid=abc123; HttpOnly" }).end("ok");
// next request: req.headers.cookie === "sid=abc123"
```

**25.** With `Accept-Encoding: gzip`, a compressible text response returns `Content-Encoding: gzip` and is far smaller. Compare `curl -s -o /dev/null -w '%{size_download}' -H 'Accept-Encoding: gzip' URL` vs without.

## E. Client-side
**26.**
```ts
const r = await fetch("http://localhost:3000/ping");
console.log(r.status, await r.json());
```

**27.**
```ts
await fetch("http://localhost:3000/echo", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ a: 1 }),
});
```

**28.** `for (const [k,v] of r.headers) console.log(k, v);`

**29.** Sequential ≈ 10×3s = 30s (each waits for the previous). Parallel ≈ 3s (all in flight; limited by the browser's ~6-per-host connection cap on HTTP/1.1). Shows why round trips dominate and why HTTP/2 multiplexing helps.

**30.**
```ts
const ac = new AbortController();
const t = setTimeout(() => ac.abort(), 500);
try { await fetch(url, { signal: ac.signal }); } finally { clearTimeout(t); }
```

## F. Stretch
**31.**
```ts
function parse(raw: string) {
  const [head, body=""] = raw.split("\r\n\r\n");
  const [reqLine, ...headerLines] = head.split("\r\n");
  const [method, path, version] = reqLine.split(" ");
  const headers = Object.fromEntries(
    headerLines.map(l => { const i=l.indexOf(":"); return [l.slice(0,i).toLowerCase(), l.slice(i+1).trim()]; })
  );
  return { method, path, version, headers, body };
}
```

**32.** `curl -v --next http://localhost:3000/ping http://localhost:3000/ping` reuses one TCP connection (you'll see `Re-using existing connection`).

**33.** With one HTTP/1.1 connection, request a `/slow` (3s) then a `/fast` on the same connection — the fast one waits behind the slow one (head-of-line blocking). HTTP/2 multiplexing removes this at the application layer.
