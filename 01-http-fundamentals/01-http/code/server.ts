/**
 * Minimal raw-Node HTTP server (no framework).
 * Run:  npx tsx server.ts
 * Test: curl -i http://localhost:3000/health
 */
import http from "node:http";

const server = http.createServer((req, res) => {
  // Log method, path, status, and latency for every request.
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    console.log(`${req.method} ${req.url} -> ${res.statusCode} (${ms.toFixed(1)}ms)`);
  });

  const { method, url } = req;

  // GET /health -> 200 JSON
  if (method === "GET" && url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ status: "ok" }));
  }

  // GET /ping -> 200 JSON
  if (method === "GET" && url === "/ping") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ pong: true }));
  }

  // GET /whoami -> echo the User-Agent header
  if (method === "GET" && url === "/whoami") {
    res.writeHead(200, { "Content-Type": "text/plain" });
    return res.end(req.headers["user-agent"] ?? "unknown");
  }

  // POST /echo -> return the request body (max 1 KB, else 413)
  if (method === "POST" && url === "/echo") {
    let body = "";
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > 1024) {
        res.writeHead(413, { "Content-Type": "text/plain" });
        res.end("Payload Too Large");
        req.destroy();
      } else {
        body += chunk;
      }
    });
    req.on("end", () => {
      if (!res.writableEnded) {
        res.writeHead(200, { "Content-Type": req.headers["content-type"] ?? "text/plain" });
        res.end(body);
      }
    });
    return;
  }

  // Unknown method on a known-ish path -> 405 with Allow header
  if (url === "/echo") {
    res.writeHead(405, { Allow: "POST" });
    return res.end();
  }

  // Everything else -> 404 JSON
  res.writeHead(404, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ error: "Not Found" }));
});

server.listen(3000, () => console.log("Listening on http://localhost:3000"));
