/**
 * ETags for revalidation (304) and for lost-update protection (412).
 * Run: npx tsx 01-http-fundamentals/15-etags/code/etag-server.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import type { AddressInfo } from "node:net";

let doc = { title: "Draft", text: "x".repeat(5000) };
const etagOf = (body: string) => `"${createHash("sha256").update(body).digest("base64url").slice(0, 16)}"`;
const matches = (header: string, tag: string) =>
  header === "*" || header.split(",").some((t) => t.trim().replace(/^W\//, "") === tag);

const server = http.createServer(async (req, res) => {
  const current = JSON.stringify(doc);
  const tag = etagOf(current);
  if (req.method === "GET") {
    res.setHeader("ETag", tag);
    res.setHeader("Cache-Control", "no-cache");
    const inm = req.headers["if-none-match"];
    if (inm && matches(inm, tag)) return void res.writeHead(304).end();
    return void res.writeHead(200, { "Content-Type": "application/json" }).end(current);
  }
  if (req.method === "PUT") {
    let raw = "";
    for await (const c of req) raw += c;
    const im = req.headers["if-match"];
    if (!im) return void res.writeHead(428).end();
    // Compare and write with no await between them. With a database, use WHERE version = ?
    if (im !== "*" && im !== etagOf(JSON.stringify(doc))) return void res.writeHead(412).end();
    doc = JSON.parse(raw);
    return void res.writeHead(200, { ETag: etagOf(JSON.stringify(doc)) }).end();
  }
  res.writeHead(405, { Allow: "GET, PUT" }).end();
});
await new Promise<void>((r) => server.listen(0, r));
const url = `http://localhost:${(server.address() as AddressInfo).port}/`;
const put = (title: string, ifMatch?: string) => fetch(url, {
  method: "PUT", body: JSON.stringify({ title, text: "" }), headers: ifMatch ? { "If-Match": ifMatch } : {},
});

const first = await fetch(url);
const tag = first.headers.get("etag")!;
const bytes = (await first.arrayBuffer()).byteLength;
const second = await fetch(url, { headers: { "If-None-Match": tag } });
console.log(`first: ${first.status}, ${bytes} bytes; second: ${second.status}, ${(await second.arrayBuffer()).byteLength} bytes`);
assert.equal(second.status, 304);

assert.equal((await put("Alice's edit", tag)).status, 200);
assert.equal((await put("Bob's edit", tag)).status, 412); // Bob was working from the old version
assert.equal((await put("no header")).status, 428);
assert.equal(doc.title, "Alice's edit");
console.log("lost update prevented: Bob got 412 and Alice's edit survived");
server.close();
server.closeAllConnections();
