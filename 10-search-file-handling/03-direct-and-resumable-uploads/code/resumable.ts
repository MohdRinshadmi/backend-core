/**
 * Uploads that survive a bad connection: continue at the offset (like tus), or send parts (like S3 multipart).
 * Then the life of an upload record: pending, checked, ready, or cleaned up.
 * Run: npx tsx 10-search-file-handling/03-direct-and-resumable-uploads/code/resumable.ts
 */
import http from "node:http";
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

const KB = 1024, sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
let seed = 7;
const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

// ── 1. A server that remembers how far it has got (the idea of tus) ─────
const uploads = new Map<string, { length: number; data: Buffer[]; offset: number }>();
let dropEvery = 0; // the connection breaks after about this many bytes
const server = http.createServer(async (req, res) => {
  if (req.method === "POST") {
    const id = randomUUID();
    uploads.set(id, { length: Number(req.headers["upload-length"]), data: [], offset: 0 });
    return res.writeHead(201, { location: `/files/${id}` }).end();
  }
  const u = uploads.get(req.url!.split("/").at(-1)!);
  if (!u) return res.writeHead(404).end();
  if (req.method === "HEAD") return res.writeHead(200, { "upload-offset": u.offset, "upload-length": u.length, "cache-control": "no-store" }).end();
  if (req.method === "PATCH") {
    if (Number(req.headers["upload-offset"]) !== u.offset) { req.resume(); return res.writeHead(409).end(); } // a gap, or an overlap
    let budget = dropEvery ? dropEvery * (0.5 + random()) : Infinity;
    try {
      for await (const chunk of req as AsyncIterable<Buffer>) {
        if (u.offset + chunk.length > u.length) return res.writeHead(413).end();
        u.data.push(chunk); // in reality: append to a file
        u.offset += chunk.length;
        if ((budget -= chunk.length) <= 0) return void req.socket.destroy(); // the tunnel
      }
    } catch { return; } // the client has gone. What has arrived stays
    return res.writeHead(204, { "upload-offset": u.offset }).end();
  }
  res.writeHead(405).end();
});
await once(server.listen(0, "127.0.0.1"), "listening");
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
const request = (method: string, url: string, headers: http.OutgoingHttpHeaders = {}, body?: Buffer) =>
  new Promise<http.IncomingMessage>((resolve, reject) => {
    const req = http.request(base + url, { method, headers: { ...headers, ...(body ? { "content-length": body.length } : {}) }, agent: false }, (res) => { res.resume(); resolve(res); });
    req.on("error", reject);
    req.end(body);
  });

const file = Buffer.from(Array.from({ length: 4096 * KB }, () => Math.floor(random() * 256)));
async function uploadResumable() {
  const { location } = (await request("POST", "/files", { "upload-length": file.length })).headers;
  for (let breaks = 0; ; breaks++) {
    const offset = Number((await request("HEAD", location!)).headers["upload-offset"]); // the server knows best
    if (offset === file.length) return { location: location!, breaks };
    await request("PATCH", location!, { "upload-offset": offset }, file.subarray(offset)).catch(() => {}); // broken off: ask again
  }
}
dropEvery = 600 * KB;
const { location, breaks } = await uploadResumable();
const received = Buffer.concat(uploads.get(location.split("/").at(-1)!)!.data);
console.log(`4 MB, the connection broke ${breaks} times: complete, and the content is the same: ${sha(received) === sha(file)}`);
assert.equal(sha(received), sha(file));
assert.ok(breaks >= 4);
dropEvery = 0;
const second = (await request("POST", "/files", { "upload-length": 10 })).headers.location!;
assert.equal((await request("PATCH", second, { "upload-offset": 5 }, Buffer.from("hello"))).statusCode, 409); // not from the start
console.log("a PATCH with the wrong offset: 409, so no gap can arise");
server.close();
server.closeAllConnections();

// ── 2. How much must be sent in total? A 1 GB file, the connection breaks every 500 MB on average ──
{
  const MB_TOTAL = 1000, BREAK = 500;
  const untilBreak = () => -Math.log(1 - random()) * BREAK; // random, without memory
  const sendInParts = (partSize: number) => {
    let sent = 0;
    for (let part = 0; part < MB_TOTAL / partSize; part++) for (;;) { const ok = untilBreak(); if (ok >= partSize) { sent += partSize; break; } sent += ok; }
    return sent;
  };
  const average = (partSize: number) => { let sum = 0; for (let i = 0; i < 4000; i++) sum += sendInParts(partSize); return Math.round(sum / 4000); };
  console.log("\n1 GB, a break every 500 MB on average    sent in total");
  const sent = [1000, 100, 10].map((size) => { const mb = average(size); console.log(`  ${size === 1000 ? "in one piece" : `parts of ${size} MB`}`.padEnd(41) + `${mb} MB`); return mb; });
  assert.ok(sent[0] > 2800 && sent[1] < 1200 && sent[2] < 1050);
}

// ── 3. Parts in any order, put together at the end (the idea of S3 multipart) ──
{
  const parts = new Map<number, { etag: string; body: Buffer }>();
  const uploadPart = (nr: number, body: Buffer) => { const etag = sha(body).slice(0, 8); parts.set(nr, { etag, body }); return { nr, etag }; };
  const complete = (list: { nr: number; etag: string }[]) => {
    for (const [i, p] of list.entries()) if (parts.get(p.nr)?.etag !== p.etag || (i && list[i - 1].nr >= p.nr)) throw new Error("InvalidPart");
    return Buffer.concat(list.map((p) => parts.get(p.nr)!.body));
  };
  const size = 1024 * KB, pieces = Array.from({ length: 4 }, (_, i) => ({ nr: i + 1, body: file.subarray(i * size, (i + 1) * size) }));
  const done = [2, 0, 3, 1, 0].map((i) => uploadPart(pieces[i].nr, pieces[i].body)); // any order, and part 1 twice
  assert.throws(() => complete(done.slice(0, 2)), /InvalidPart/); // wrong order
  const list = [...new Map(done.map((d) => [d.nr, d])).values()].sort((a, b) => a.nr - b.nr);
  assert.equal(sha(complete(list)), sha(file));
  console.log("\nfour parts in mixed order, one of them twice: put together correctly");
}

// ── 4. The server never sees the bytes, so it must check afterwards ─────
{
  type Upload = { key: string; user: string; maxBytes: number; state: "pending" | "ready" | "rejected"; createdAt: number };
  const bucket = new Map<string, { size: number; head: Buffer }>(), table = new Map<string, Upload>();
  const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
  let now = 0;
  const begin = (user: string) => { const id = `u${table.size + 1}`; table.set(id, { key: `incoming/${id}`, user, maxBytes: 5_000_000, state: "pending", createdAt: now }); return id; };
  const finish = (id: string, user: string) => {
    const u = table.get(id);
    if (!u || u.user !== user) return 404;
    if (u.state !== "pending") return u.state; // asked twice: the same answer
    const o = bucket.get(u.key); // HEAD, plus a GET of the first bytes
    if (!o) return 409;
    u.state = o.size <= u.maxBytes && o.head.subarray(0, 4).equals(PNG) ? "ready" : "rejected";
    if (u.state === "rejected") bucket.delete(u.key);
    return u.state;
  };
  const cleanUp = () => { let n = 0; for (const [id, u] of table) if (u.state === "pending" && now - u.createdAt > 86_400) { bucket.delete(u.key); table.delete(id); n++; } return n; };

  const [good, wrong, huge, never] = [begin("ada"), begin("ada"), begin("ada"), begin("ada")];
  const tooEarly = finish(good, "ada");
  bucket.set(`incoming/${good}`, { size: 40_000, head: PNG });
  bucket.set(`incoming/${wrong}`, { size: 900, head: Buffer.from("<script>") });
  bucket.set(`incoming/${huge}`, { size: 9e9, head: PNG });
  bucket.set(`incoming/${never}`, { size: 40_000, head: PNG }); // uploaded, but the browser was closed before "finish"
  const answers = { "before uploading": tooEarly, "by somebody else": finish(good, "eve"), "a real picture": finish(good, "ada"), "asked twice": finish(good, "ada"), "HTML as PNG": finish(wrong, "ada"), "9 GB": finish(huge, "ada") };
  console.log("\nfinishing an upload");
  for (const [what, a] of Object.entries(answers)) console.log(`  ${what.padEnd(18)} ${a}`);
  assert.deepEqual(Object.values(answers), [409, 404, "ready", "ready", "rejected", "rejected"]);
  now = 90_000;
  console.log(`after a day: ${cleanUp()} abandoned upload removed, ${bucket.size} object left`);
  assert.deepEqual([...bucket.keys()], [`incoming/${good}`]);
}
