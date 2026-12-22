/**
 * A file server with ranges: seek in a video, continue a broken download, notice a changed file.
 * Then file names in headers, and a CSV export as a stream, without formulas.
 * Run: npx tsx 10-search-file-handling/04-downloads/code/downloads.ts
 */
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { Readable, Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

// ── Ranges (RFC 9110, section 14). Several ranges at once are allowed to be ignored, and we do ──
type Range = { start: number; end: number } | "whole" | "unsatisfiable";
function parseRange(header: string | undefined, size: number): Range {
  const m = /^bytes=(\d*)-(\d*)$/.exec(header ?? "");
  if (!m || (!m[1] && !m[2])) return "whole"; // not understood: send everything
  if (!m[1]) { const last = Number(m[2]); return last && size ? { start: Math.max(0, size - last), end: size - 1 } : "unsatisfiable"; } // bytes=-500: the last 500
  const start = Number(m[1]), end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (m[2] && Number(m[2]) < start) return "whole";
  return start < size ? { start, end } : "unsatisfiable";
}
const cases: [string, unknown][] = [
  ["bytes=0-99", { start: 0, end: 99 }], ["bytes=900-", { start: 900, end: 999 }], ["bytes=-100", { start: 900, end: 999 }], ["bytes=990-5000", { start: 990, end: 999 }],
  ["bytes=1000-", "unsatisfiable"], ["bytes=-0", "unsatisfiable"], ["bytes=50-10", "whole"], ["lines=1-2", "whole"], ["bytes=-", "whole"],
];
for (const [header, expected] of cases) assert.deepEqual(parseRange(header, 1000), expected, header);
console.log(`ranges: ${cases.length} cases correct`);

/** A name for old and new browsers. Quotes and line breaks from users must not get into the header. */
function disposition(name: string, kind: "attachment" | "inline" = "attachment") {
  const clean = name.replace(/[\x00-\x1f\x7f/\\]/g, "_");
  const simple = clean.normalize("NFKD").replace(/[^\x20-\x7e]/g, "").replace(/["%]/g, "_");
  return `${kind}; filename="${simple}"; filename*=UTF-8''${encodeURIComponent(clean).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`;
}
console.log(`\n${disposition("Rechnung für Zoë.pdf")}`);
const nasty = disposition('a"; filename="x.exe\r\nSet-Cookie: admin=1');
assert.ok(!/[\r\n]/.test(nasty) && nasty.match(/filename="/g)!.length === 1);

// ── The server ──────────────────────────────────────────────────────────
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "downloads-")), file = path.join(dir, "film.bin");
const version = (byte: number) => fs.writeFileSync(file, Buffer.alloc(8_000_000, byte).map((b, i) => (b + i * 31) & 255));
version(1);
let breakAfter = Infinity;
const server = http.createServer(async (req, res) => {
  const handle = await fs.promises.open(file);
  try {
    const stat = await handle.stat();
    const etag = `"${createHash("sha256").update(`${stat.size}:${stat.mtimeMs}`).digest("base64url").slice(0, 16)}"`;
    const headers = { "accept-ranges": "bytes", etag, "content-type": "video/mp4", "content-disposition": disposition("Mein Film.mp4", "inline"), "x-content-type-options": "nosniff" };
    if (req.headers["if-none-match"] === etag) return void res.writeHead(304, { etag }).end();
    const mayContinue = !req.headers["if-range"] || req.headers["if-range"] === etag; // otherwise the halves do not fit together
    const range = mayContinue ? parseRange(req.headers.range, stat.size) : "whole";
    if (range === "unsatisfiable") return void res.writeHead(416, { "content-range": `bytes */${stat.size}` }).end();
    const { start, end } = range === "whole" ? { start: 0, end: stat.size - 1 } : range;
    res.writeHead(range === "whole" ? 200 : 206, { ...headers, "content-length": end - start + 1, ...(range === "whole" ? {} : { "content-range": `bytes ${start}-${end}/${stat.size}` }) });
    if (req.method === "HEAD") return void res.end();
    let sent = 0;
    await pipeline(handle.createReadStream({ start, end, autoClose: false }), async function* (source: AsyncIterable<Buffer>) {
      for await (const c of source) { yield c; if ((sent += c.length) >= breakAfter) throw new Error("the line is dead"); }
    }, res);
  } catch { res.destroy(); } // the status has been sent. All that is left is to break off
  finally { await handle.close(); }
});
await once(server.listen(0, "127.0.0.1"), "listening");
const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/film`;
const ask = async (headers: Record<string, string>) => { const r = await fetch(url, { headers }); return { status: r.status, length: (await r.arrayBuffer()).byteLength, range: r.headers.get("content-range"), etag: r.headers.get("etag")! }; };

const whole = await ask({}), part = await ask({ range: "bytes=4000000-4000999" });
console.log(`\nwhole file: ${whole.status}, ${whole.length} bytes\nin the middle: ${part.status}, ${part.length} bytes, ${part.range}`);
assert.deepEqual([whole.status, whole.length, part.status, part.length], [200, 8_000_000, 206, 1000]);
assert.equal((await ask({ range: "bytes=9000000-" })).status, 416);
assert.equal((await ask({ "if-none-match": whole.etag })).status, 304);

/** Continues after each break. If-Range: "only if it is still the same file, otherwise all of it from the beginning" */
async function download(afterBreak: () => void = () => {}) {
  let got: Buffer[] = [], have = 0, etag = "", requests = 0, transferred = 0;
  for (;;) {
    const r = await fetch(url, { headers: have ? { range: `bytes=${have}-`, "if-range": etag } : {} });
    requests++;
    if (r.status === 200) { got = []; have = 0; etag = r.headers.get("etag")!; } // new from the start
    try { for await (const c of r.body as unknown as AsyncIterable<Uint8Array>) { got.push(Buffer.from(c)); have += c.length; transferred += c.length; } return { data: Buffer.concat(got), requests, transferred }; }
    catch { afterBreak(); }
  }
}
breakAfter = 3_000_000;
const resumed = await download();
console.log(`\nbreaks every 3 MB: ${resumed.requests} requests, ${(resumed.transferred / 1e6).toFixed(1)} MB transferred for a file of 8 MB`);
assert.ok(resumed.data.equals(fs.readFileSync(file)) && resumed.requests === 3 && resumed.transferred < 8_100_000);
let changed = false;
const afterChange = await download(() => { if (!changed) { changed = true; version(2); fs.utimesSync(file, 1, 1); } });
console.log(`file replaced in between: started again, and the result is the new file: ${afterChange.data.equals(fs.readFileSync(file))}`);
assert.ok(afterChange.data.equals(fs.readFileSync(file)));
server.close();
server.closeAllConnections();
fs.rmSync(dir, { recursive: true, force: true });

// ── CSV: quoting, formulas, and 200,000 rows without collecting them ────
function cell(value: string | number) {
  let s = String(value);
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`; // otherwise Excel calculates what a user has typed in
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
}
const line = [cell('Zoë "Z" Müller'), cell('=HYPERLINK("http://evil.example","click")'), cell(-5)].join(",");
console.log(`\nCSV row: ${line}`);
assert.equal(line, `"Zoë ""Z"" Müller","'=HYPERLINK(""http://evil.example"",""click"")",-5`);

let fetched = 0, received = 0, mostWaiting = 0;
async function* rows() { for (let i = 0; i < 200_000; i++) { fetched++; yield `${i},${cell(`customer ${i}`)}\r\n`; } } // in reality a database cursor
await pipeline(Readable.from(rows(), { highWaterMark: 100 }), new Writable({
  objectMode: true, highWaterMark: 100,
  write(_row, _encoding, next) { received++; mostWaiting = Math.max(mostWaiting, fetched - received); if (received % 1000) next(); else setImmediate(next); }, // a slow receiver
}));
console.log(`export of 200,000 rows to a slow receiver: never more than ${mostWaiting} rows waiting in memory`);
assert.equal(received, 200_000);
assert.ok(mostWaiting <= 250); // both buffers together, not the whole table
