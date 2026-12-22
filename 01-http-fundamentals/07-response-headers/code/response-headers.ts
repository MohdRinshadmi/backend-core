/**
 * Response headers: byte lengths, security defaults, "headers already sent", and Vary.
 * Run: npx tsx 01-http-fundamentals/07-response-headers/code/response-headers.ts
 */
import http from "node:http";
import net from "node:net";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

const name = "വിദ്യ";
console.log(`"${name}": ${name.length} characters in JavaScript, ${Buffer.byteLength(name)} bytes on the wire`);

let lateError = "";
const server = http.createServer((req, res) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Security-Policy", "default-src 'self'; frame-ancestors 'none'");
  if (req.url === "/right" || req.url === "/wrong") {
    const body = JSON.stringify({ name });
    const length = req.url === "/right" ? Buffer.byteLength(body) : body.length; // /wrong counts characters
    res.writeHead(200, { "Content-Type": "application/json; charset=utf-8", "Content-Length": length });
    return void res.end(body);
  }
  if (req.url === "/late") {
    res.write("started "); // the status line and headers have now left
    try { res.setHeader("X-Late", "1"); } catch (e) { lateError = (e as NodeJS.ErrnoException).code!; }
    return void res.end("finished");
  }
  if (req.url === "/greeting") {
    const french = req.headers["accept-language"]?.startsWith("fr");
    res.writeHead(200, { Vary: "Accept-Language" });
    return void res.end(french ? "Bonjour" : "Hello");
  }
  res.writeHead(404).end();
});
await new Promise<void>((r) => server.listen(0, r));
const { port } = server.address() as AddressInfo;

/** Raw client on a fresh connection, so nothing repairs mistakes for us. */
const get = (path: string, headers: http.OutgoingHttpHeaders = {}) =>
  new Promise<{ body: string; headers: http.IncomingHttpHeaders }>((resolve, reject) => {
    http.get({ port, path, headers, agent: false }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (c) => chunks.push(c)).on("end", () => resolve({ body: Buffer.concat(chunks).toString(), headers: res.headers }));
    }).on("error", reject);
  });

assert.deepEqual(JSON.parse((await get("/right")).body), { name });
// Read /wrong from a raw socket, the way a simple client does: take Content-Length bytes and stop
const raw = await new Promise<Buffer>((resolve) => {
  const chunks: Buffer[] = [];
  const s = net.connect({ port }, () => s.write("GET /wrong HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n"));
  s.on("data", (c) => chunks.push(c)).on("close", () => resolve(Buffer.concat(chunks)));
});
const bodyStart = raw.indexOf("\r\n\r\n") + 4;
const promised = Number(/content-length: (\d+)/i.exec(raw.toString())![1]);
const cut = raw.subarray(bodyStart, bodyStart + promised).toString();
assert.throws(() => JSON.parse(cut));
console.log("wrong Content-Length → truncated body:", cut);
await assert.rejects(get("/wrong"), { code: "HPE_CLOSED_CONNECTION" }); // a strict client refuses the extra bytes

const late = await get("/late");
assert.equal(lateError, "ERR_HTTP_HEADERS_SENT");
assert.equal(late.headers["transfer-encoding"], "chunked"); // length unknown at the start
assert.equal(late.headers["x-content-type-options"], "nosniff");

// A shared cache, with and without respect for Vary
async function cached(store: Map<string, string>, lang: string, honourVary: boolean) {
  const key = "/greeting" + (honourVary ? `|${lang}` : "");
  if (!store.has(key)) store.set(key, (await get("/greeting", { "accept-language": lang })).body);
  return store.get(key);
}
const bad = new Map<string, string>(), good = new Map<string, string>();
await cached(bad, "fr", false);
await cached(good, "fr", true);
assert.equal(await cached(bad, "en", false), "Bonjour"); // an English user gets French
assert.equal(await cached(good, "en", true), "Hello");
console.log("ignoring Vary served French to an English reader; honouring it fixed that");
server.close();
