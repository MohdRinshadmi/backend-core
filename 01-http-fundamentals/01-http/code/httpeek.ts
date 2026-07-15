/**
 * HTTPeek — a local request inspector (mini httpbin).
 * Mini project for Topic 01. Run: npx tsx httpeek.ts
 *
 * Routes:
 *   GET  /                -> HTML index of routes
 *   ANY  /inspect         -> JSON echo of method/path/query/headers/body
 *   GET  /status/:code    -> respond with that status code
 *   GET  /delay/:seconds  -> respond after N seconds (max 10)
 *   GET  /headers         -> request headers as JSON
 *   POST /echo            -> echo body with same Content-Type
 * Rejects bodies > 10 KB with 413. Logs: METHOD path -> status (Nms)
 */
import http from "node:http";

const MAX_BODY = 10 * 1024;

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = "";
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) reject(Object.assign(new Error("too large"), { code: 413 }));
      else body += c;
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const start = process.hrtime.bigint();
  res.on("finish", () => {
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    console.log(`${req.method} ${req.url} -> ${res.statusCode} (${ms.toFixed(1)}ms)`);
  });

  const u = new URL(req.url ?? "/", "http://localhost");
  const path = u.pathname;

  const json = (code: number, obj: unknown) => {
    res.writeHead(code, { "Content-Type": "application/json" });
    res.end(JSON.stringify(obj, null, 2));
  };

  try {
    // GET / -> HTML index
    if (path === "/" && req.method === "GET") {
      res.writeHead(200, { "Content-Type": "text/html" });
      return res.end(`<h1>HTTPeek</h1><ul>
        <li>ANY /inspect</li><li>GET /status/:code</li>
        <li>GET /delay/:seconds</li><li>GET /headers</li><li>POST /echo</li></ul>`);
    }

    // GET /headers
    if (path === "/headers" && req.method === "GET") {
      return json(200, req.headers);
    }

    // GET /status/:code
    const statusMatch = path.match(/^\/status\/(\d{3})$/);
    if (statusMatch && req.method === "GET") {
      const code = Number(statusMatch[1]);
      res.writeHead(code, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ status: code }));
    }

    // GET /delay/:seconds  (max 10)
    const delayMatch = path.match(/^\/delay\/(\d+)$/);
    if (delayMatch && req.method === "GET") {
      const secs = Math.min(Number(delayMatch[1]), 10);
      return setTimeout(() => json(200, { delayed: secs }), secs * 1000);
    }

    // POST /echo -> echo body with same Content-Type
    if (path === "/echo" && req.method === "POST") {
      const body = await readBody(req);
      res.writeHead(200, { "Content-Type": req.headers["content-type"] ?? "text/plain" });
      return res.end(body);
    }

    // ANY /inspect -> full echo
    if (path === "/inspect") {
      const body = req.method === "GET" || req.method === "HEAD" ? "" : await readBody(req);
      return json(200, {
        method: req.method,
        path,
        query: Object.fromEntries(u.searchParams),
        headers: req.headers,
        body,
      });
    }

    json(404, { error: "Not Found" });
  } catch (err: any) {
    if (err?.code === 413) return json(413, { error: "Payload Too Large" });
    json(500, { error: "Internal Server Error" });
  }
});

server.listen(3000, () => console.log("HTTPeek on http://localhost:3000"));
