/**
 * A real API, and a client that follows the browser's CORS rules. Shows what CORS stops, and what it does not.
 * Run: npx tsx 08-security/05-cors/code/cors.ts
 */
import http from "node:http";
import type { AddressInfo } from "node:net";
import assert from "node:assert/strict";

const serve = async (handler: http.RequestListener) => {
  const server = http.createServer(handler);
  await new Promise<void>((r) => server.listen(0, r));
  return { url: `http://localhost:${(server.address() as AddressInfo).port}`, close: () => { server.close(); server.closeAllConnections(); } };
};

// ── The browser: sends Origin, asks first if needed, and decides whether the page may read the answer
const log: string[] = [];
async function browser(origin: string, url: string, o: { method?: string; headers?: Record<string, string>; body?: string; credentials?: boolean } = {}) {
  const method = o.method ?? "GET", headers = new Headers(o.headers);
  const simpleType = ["text/plain", "application/x-www-form-urlencoded", "multipart/form-data"];
  const names = Object.keys(o.headers ?? {}).map((h) => h.toLowerCase());
  const unusual = names.filter((h) => !["accept", "accept-language", "content-language"].includes(h) && !(h === "content-type" && simpleType.includes(headers.get(h)!)));
  const mayRead = (r: Response) => {
    const allow = r.headers.get("access-control-allow-origin");
    if (o.credentials) return allow === origin && r.headers.get("access-control-allow-credentials") === "true"; // "*" does not count here
    return allow === "*" || allow === origin;
  };
  const has = (r: Response, name: string, wanted: string) => (r.headers.get(name) ?? "").toLowerCase().split(/\s*,\s*/).includes(wanted.toLowerCase());
  if (!["GET", "HEAD", "POST"].includes(method) || unusual.length) {
    log.push("OPTIONS");
    const ask: Record<string, string> = { Origin: origin, "Access-Control-Request-Method": method };
    if (unusual.length) ask["Access-Control-Request-Headers"] = unusual.join(",");
    const r = await fetch(url, { method: "OPTIONS", headers: ask });
    const methodOk = ["GET", "HEAD", "POST"].includes(method) || has(r, "access-control-allow-methods", method);
    if (!r.ok || !mayRead(r) || !methodOk || !unusual.every((h) => has(r, "access-control-allow-headers", h))) return "blocked before sending";
  }
  headers.set("Origin", origin);
  if (o.credentials) headers.set("Cookie", "session=ada"); // the browser adds it by itself
  log.push(method);
  const r = await fetch(url, { method, headers, body: o.body });
  return mayRead(r) ? await r.text() : "sent, but the page may not read the answer";
}

// ── The server
const trusted = new Set(["https://app.example"]);
let orders = 0;
const api = await serve((req, res) => {
  const origin = req.headers.origin;
  res.setHeader("Vary", "Origin"); // always, or a cache gives the answer for one origin to another
  if (origin && trusted.has(origin)) res.setHeader("Access-Control-Allow-Origin", origin).setHeader("Access-Control-Allow-Credentials", "true");
  if (req.method === "OPTIONS" && req.headers["access-control-request-method"]) {
    if (origin && trusted.has(origin)) res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE").setHeader("Access-Control-Allow-Headers", "content-type, authorization").setHeader("Access-Control-Max-Age", "600");
    return res.writeHead(204).end();
  }
  if (req.method === "POST") orders++;
  res.end(req.headers.cookie ? "ada's data" : "public data");
});
const good = "https://app.example", evil = "https://evil.example";

// 1. Reading
assert.equal(await browser(good, api.url, { credentials: true }), "ada's data");
assert.equal(await browser(evil, api.url, { credentials: true }), "sent, but the page may not read the answer");

// 2. Writing. A plain POST is not stopped: it arrives, and only the answer is hidden
const before = orders;
const plain = await browser(evil, api.url, { method: "POST", headers: { "Content-Type": "text/plain" }, body: "{}", credentials: true });
console.log(`foreign page, plain POST: ${plain}. Orders created: ${orders - before}`);
assert.equal(orders - before, 1);

// 3. With JSON the browser asks first, and the request is never sent
const json = await browser(evil, api.url, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}", credentials: true });
console.log(`foreign page, JSON POST:  ${json}. Orders created: ${orders - before - 1}`);
assert.equal(json, "blocked before sending");
assert.equal(orders - before, 1);

// 4. The own app: OPTIONS, then the real request
log.length = 0;
assert.equal(await browser(good, api.url, { method: "DELETE", headers: { Authorization: "Bearer x" } }), "public data");
console.log("own app, DELETE:         ", log.join(" → "));
assert.deepEqual(log, ["OPTIONS", "DELETE"]);

// 5. Outside a browser there is no CORS at all
assert.equal(await (await fetch(api.url, { headers: { Origin: evil, Cookie: "session=ada" } })).text(), "ada's data");
console.log("curl or any server:       reads everything, CORS is only a rule for browsers");

// 6. Four ways to check the origin wrongly
const careless: Record<string, (o: string) => boolean> = {
  "send back any origin": () => true,
  "endsWith('example')": (o) => o.endsWith("example"),
  "startsWith": (o) => o.startsWith("https://app.example"),
  "regex without escape": (o) => /^https:\/\/app.example$/.test(o),
  "exact list": (o) => trusted.has(o),
};
const attackers = ["https://evil.example", "https://app.example.evil.test", "https://appxexample"];
console.log("\norigins of attackers that get through:");
const through = Object.entries(careless).map(([name, ok]) => { const n = attackers.filter(ok); console.log(`  ${name.padEnd(22)} ${n.length ? n.join("  ") : "none"}`); return n.length; });
assert.deepEqual(through, [3, 2, 1, 1, 0]);
assert.ok(careless["exact list"](good));

// 7. "*" together with cookies is refused by the browser
const open = await serve((_req, res) => res.setHeader("Access-Control-Allow-Origin", "*").setHeader("Access-Control-Allow-Credentials", "true").end("open data"));
assert.equal(await browser(evil, open.url), "open data");
assert.equal(await browser(evil, open.url, { credentials: true }), "sent, but the page may not read the answer");
api.close();
open.close();
