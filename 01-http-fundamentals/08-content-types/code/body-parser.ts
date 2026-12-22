/**
 * A body parser for the three common request formats.
 * Teaching code: multipart is held in memory. Use a streaming parser such as busboy in production.
 * Run: npx tsx 01-http-fundamentals/08-content-types/code/body-parser.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

const fail = (status: number, message: string) => Object.assign(new Error(message), { status });
type Part = { name: string; filename?: string; type?: string; data: Buffer };

function multipart(body: Buffer, boundary: string): Part[] {
  const mark = Buffer.from(`\r\n--${boundary}`);
  const buf = Buffer.concat([Buffer.from("\r\n"), body]); // so the first boundary looks like the others
  const parts: Part[] = [];
  let at = buf.indexOf(mark);
  if (at < 0) throw fail(400, "boundary not found");
  while (true) {
    const start = at + mark.length;
    if (buf.subarray(start, start + 2).toString() === "--") return parts; // the closing boundary
    const headEnd = buf.indexOf("\r\n\r\n", start);
    const next = buf.indexOf(mark, headEnd);
    if (headEnd < 0 || next < 0) throw fail(400, "unterminated part");
    const head = buf.subarray(start, headEnd).toString();
    const name = /[; ]name="([^"]*)"/i.exec(head)?.[1];
    if (name === undefined) throw fail(400, "part without a name");
    parts.push({
      name,
      filename: /filename="([^"]*)"/i.exec(head)?.[1],
      type: /^content-type: *(.+)$/im.exec(head)?.[1]?.trim(),
      data: buf.subarray(headEnd + 4, next),
    });
    at = next;
  }
}

const parsers: Record<string, (b: Buffer, header: string) => unknown> = {
  "application/json": (b) => { try { return JSON.parse(b.toString("utf8")); } catch { throw fail(400, "invalid JSON"); } },
  "application/x-www-form-urlencoded": (b) => Object.fromEntries(new URLSearchParams(b.toString("utf8"))),
  "multipart/form-data": (b, header) => {
    const boundary = /boundary="?([^";]+)"?/i.exec(header)?.[1];
    if (!boundary) throw fail(400, "no boundary");
    return multipart(b, boundary).map((p) => ({ ...p, data: p.filename ? `${p.data.length} bytes` : p.data.toString("utf8") }));
  },
};

async function readBody(req: http.IncomingMessage, limit = 100_000): Promise<unknown> {
  const header = req.headers["content-type"] ?? "";
  const parse = parsers[header.split(";")[0].trim().toLowerCase()];
  if (!parse) throw fail(415, "unsupported format");
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const c of req) {
    if ((size += c.length) > limit) throw fail(413, "too large");
    chunks.push(c);
  }
  return parse(Buffer.concat(chunks), header); // decode once, when every byte has arrived
}

const server = http.createServer(async (req, res) => {
  try { res.end(JSON.stringify(await readBody(req))); }
  catch (e: any) { if (!res.destroyed) res.writeHead(e.status ?? 500, { Connection: "close" }).end(JSON.stringify({ error: e.message })); }
});
await new Promise<void>((r) => server.listen(0, r));
const url = `http://localhost:${(server.address() as AddressInfo).port}/`;
const send = async (body: any, type?: string) => {
  const r = await fetch(url, { method: "POST", body, headers: type ? { "Content-Type": type } : {} });
  return { status: r.status, body: (await r.json()) as any };
};

assert.deepEqual((await send('{"city":"Kochi"}', "application/json; charset=utf-8")).body, { city: "Kochi" });
assert.deepEqual((await send(new URLSearchParams({ q: "fish & chips" }))).body, { q: "fish & chips" });

const form = new FormData();
form.set("title", "വിദ്യ");
form.set("photo", new Blob([new Uint8Array([0xff, 0xd8, 13, 10, 45, 45, 0])], { type: "image/jpeg" }), "a.jpg"); // contains \r\n--
const parts = (await send(form)).body;
console.log(parts);
assert.deepEqual(parts, [{ name: "title", data: "വിദ്യ" }, { name: "photo", filename: "a.jpg", type: "image/jpeg", data: "7 bytes" }]);

assert.equal((await send("{oops", "application/json")).status, 400);
assert.equal((await send("<a/>", "text/xml")).status, 415);
// 413 is checked directly, because a client may see a reset instead if it is still sending
async function* big() { for (let i = 0; i < 3; i++) yield Buffer.alloc(50_000); }
await assert.rejects(readBody(Object.assign(big(), { headers: { "content-type": "application/json" } }) as any), { status: 413 });

const broken = [...Buffer.from("é")].map((b) => Buffer.from([b]).toString()).join("");
console.log(`"é" decoded one chunk at a time becomes "${broken}"`);
assert.notEqual(broken, "é");
server.close();
server.closeAllConnections();
