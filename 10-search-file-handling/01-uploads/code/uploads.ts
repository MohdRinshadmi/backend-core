/**
 * A streaming multipart parser and an upload server: constant memory, limits while reading, nothing left behind.
 * Teaching code. In production use busboy. Run: npx tsx 10-search-file-handling/01-uploads/code/uploads.ts
 */
import http from "node:http";
import net from "node:net";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import { pipeline } from "node:stream/promises";
import { setTimeout as sleep } from "node:timers/promises";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

class Refused extends Error { constructor(readonly status: number, message: string) { super(message); } }

// ── The parser. It never holds more than one chunk and the length of a boundary ──
type Part = { name: string; filename?: string; type: string; body: AsyncGenerator<Buffer> };
async function* multipart(source: AsyncIterable<Buffer>, boundary: string): AsyncGenerator<Part> {
  const input = source[Symbol.asyncIterator]();
  const delimiter = Buffer.from(`\r\n--${boundary}`);
  let buf = Buffer.from("\r\n"); // so that the very first boundary looks like all the others
  const more = async () => {
    const { value, done } = await input.next();
    if (done) throw new Refused(400, "body ended in the middle");
    buf = Buffer.concat([buf, value as Buffer]);
  };
  /** Everything up to the next boundary. Its first half may be at the end of this chunk, so that much is held back. */
  async function* untilBoundary() {
    for (;;) {
      const at = buf.indexOf(delimiter);
      if (at >= 0) { if (at) yield buf.subarray(0, at); buf = buf.subarray(at + delimiter.length); return; }
      const safe = buf.length - delimiter.length;
      if (safe > 0) { const out = buf.subarray(0, safe); buf = buf.subarray(safe); yield out; }
      await more();
    }
  }
  for await (const _ of untilBoundary()); // whatever stands before the first part
  for (;;) {
    while (buf.length < 2) await more();
    if (buf.subarray(0, 2).toString() === "--") return; // the last boundary
    let end: number;
    while ((end = buf.indexOf("\r\n\r\n")) < 0) { if (buf.length > 8192) throw new Refused(400, "part headers too long"); await more(); }
    const head = buf.subarray(0, end).toString("utf8");
    buf = buf.subarray(end + 4);
    const body = untilBoundary();
    yield {
      name: /[; ]name="([^"]*)"/i.exec(head)?.[1] ?? "", filename: /filename="([^"]*)"/i.exec(head)?.[1],
      type: /^content-type: *(\S+)/im.exec(head)?.[1] ?? "text/plain", body,
    };
    for await (const _ of body); // skip what the caller has not read
  }
}

// 1. The same body, cut into portions of every size. A naive parser fails as soon as a boundary is cut
{
  const X = "----X", file = "first line\r\n--not the boundary\r\n------", text = [
    `--${X}\r\nContent-Disposition: form-data; name="title"\r\n\r\nHoliday ü\r\n`,
    `--${X}\r\nContent-Disposition: form-data; name="photo"; filename="a.txt"\r\nContent-Type: text/plain\r\n\r\n${file}\r\n--${X}--\r\n`].join("");
  const whole = Buffer.from(text);
  for (let size = 1; size <= whole.length; size++) {
    const chunks = (async function* () { for (let i = 0; i < whole.length; i += size) yield whole.subarray(i, i + size); })();
    const seen: string[] = [];
    for await (const part of multipart(chunks, X)) {
      const body: Buffer[] = [];
      for await (const c of part.body) body.push(c);
      seen.push(`${part.name}=${Buffer.concat(body)}`);
    }
    assert.deepEqual(seen, ["title=Holiday ü", `photo=${file}`], `portions of ${size} bytes`);
  }
  console.log(`parser: correct for all ${whole.length} portion sizes`);
}

// ── The server ──────────────────────────────────────────────────────────
const MB = 1024 * 1024, LIMIT = 100 * MB;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "uploads-"));
const files = () => fs.readdirSync(dir);

async function store(part: Part) {
  const id = randomUUID(), temporary = path.join(dir, `${id}.part`); // never the name from outside
  const hash = createHash("sha256");
  let bytes = 0;
  try {
    await pipeline(part.body, async function* (source: AsyncIterable<Buffer>) {
      for await (const chunk of source) {
        if ((bytes += chunk.length) > LIMIT) throw new Refused(413, `more than ${LIMIT / MB} MB`); // counted, not believed
        hash.update(chunk);
        yield chunk;
      }
    }, fs.createWriteStream(temporary, { flags: "wx" }));
    if (!bytes) throw new Refused(400, "empty file");
    fs.renameSync(temporary, path.join(dir, id)); // visible only when complete
    return { id, bytes, sha256: hash.digest("hex"), originalName: part.filename };
  } catch (e) {
    fs.rmSync(temporary, { force: true });
    throw e;
  }
}
let peak = 0;
const measure = () => { peak = Math.max(peak, process.memoryUsage().arrayBuffers); };
setFlagsFromString("--expose-gc");
const collectGarbage = runInNewContext("gc") as () => void; // only for honest measuring. Never do this in production
const server = http.createServer(async (req, res) => {
  const reply = (status: number, body: object) => { if (!res.headersSent) res.writeHead(status, { "content-type": "application/json", connection: "close" }).end(JSON.stringify(body)); };
  try {
    if (req.url === "/buffered") { // the simple way: everything into memory first
      const chunks: Buffer[] = [];
      for await (const c of req) chunks.push(c as Buffer);
      const all = Buffer.concat(chunks); // now everything exists twice
      measure();
      return reply(201, { bytes: all.length });
    }
    const boundary = /^multipart\/form-data;.*boundary="?([^";]+)/i.exec(req.headers["content-type"] ?? "")?.[1];
    if (!boundary) throw new Refused(415, "multipart/form-data expected");
    if (Number(req.headers["content-length"] ?? 0) > LIMIT + 10_000) throw new Refused(413, "too large"); // cheap, before reading anything
    for await (const part of multipart(req as AsyncIterable<Buffer>, boundary)) if (part.filename !== undefined) return reply(201, await store(part));
    throw new Refused(400, "no file");
  } catch (e) { reply(e instanceof Refused ? e.status : 500, { error: (e as Error).message }); }
});
await once(server.listen(0, "127.0.0.1"), "listening");
const { port } = server.address() as AddressInfo;

/** Sends `megabytes` in portions, without saying how many there will be. */
function upload(url: string, megabytes: number, abortAfter = Infinity) {
  const chunk = Buffer.alloc(MB, 7), hash = createHash("sha256");
  return new Promise<{ status: number; body: { id?: string; bytes?: number; sha256?: string; error?: string }; sent: string }>((resolve, reject) => {
    const req = http.request({ port, path: url, method: "POST", agent: false, headers: { "content-type": "multipart/form-data; boundary=B" } }, async (res) => {
      let text = "";
      for await (const c of res) text += c;
      resolve({ status: res.statusCode!, body: JSON.parse(text), sent: hash.digest("hex") });
      req.destroy();
    });
    req.on("error", reject);
    (async () => {
      req.write('--B\r\nContent-Disposition: form-data; name="f"; filename="../../evil.sh"\r\nContent-Type: image/png\r\n\r\n');
      for (let i = 0; i < megabytes && !req.destroyed; i++) {
        if (i === abortAfter) return req.destroy(new Error("connection lost"));
        hash.update(chunk);
        if (!req.write(chunk)) await new Promise<void>((go) => { const f = () => { req.off("drain", f); req.off("close", f); go(); }; req.on("drain", f); req.on("close", f); });
        measure();
      }
      if (!req.destroyed) req.end("\r\n--B--\r\n");
    })();
  });
}

// 2. Memory: collecting against streaming
const used: Record<string, number> = {};
for (const url of ["/buffered", "/stream"]) {
  for (let i = 0; i < 3; i++) { collectGarbage(); await sleep(20); } // the previous round must not count
  const before = process.memoryUsage().arrayBuffers;
  peak = 0;
  const r = await upload(url, 80);
  used[url] = Math.round((peak - before) / MB);
  console.log(`80 MB to ${url.padEnd(9)}  ${r.status}   highest memory for buffers: ${used[url]} MB`);
  assert.equal(r.status, 201);
  if (url === "/stream") {
    assert.equal(r.body.sha256, r.sent); // byte for byte the same, hashed on the way
    assert.deepEqual(files(), [r.body.id]); // a random name, not evil.sh
    fs.rmSync(path.join(dir, r.body.id!));
  }
}
assert.ok(used["/buffered"] > 150); // the portions, and then all of them joined
assert.ok(used["/stream"] >= 0 && used["/stream"] < 80); // less than the file, however late the garbage is collected

// 3. Too large, without Content-Length: refused on the way
const tooLarge = await upload("/stream", 150).catch((e: Error) => ({ status: 0, body: { error: e.message } })); // the rest is never read, so some systems reset the connection
console.log(`\n150 MB, limit 100 MB:   ${tooLarge.status || "connection closed"}, files left behind: ${files().length}`);
assert.ok(tooLarge.status === 413 || tooLarge.status === 0);

// 4. The user loses the connection at 30 of 80 MB
await assert.rejects(upload("/stream", 80, 30));
for (let i = 0; i < 100 && files().length; i++) await sleep(20);
console.log(`connection lost:        files left behind: ${files().length}`);
assert.equal(files().length, 0);

// 5. Content-Length too large: refused before a single byte of the file
const socket = net.connect(port, "127.0.0.1");
socket.write(`POST /stream HTTP/1.1\r\nHost: x\r\nContent-Type: multipart/form-data; boundary=B\r\nContent-Length: ${5000 * MB}\r\n\r\n`);
const [answer] = (await once(socket, "data")) as [Buffer];
socket.destroy();
console.log(`announces 5 GB:         ${answer.toString().split("\r\n")[0]}`);
assert.match(answer.toString(), /^HTTP\/1.1 413/);

server.close();
server.closeAllConnections();
fs.rmSync(dir, { recursive: true, force: true });
