/**
 * Constant memory for any amount of data, and the traps on the way.
 * Run: npx tsx 07-performance-scalability/04-memory-and-streams/code/streams.ts
 */
import { PassThrough, Readable, Writable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip, createGzip } from "node:zlib";
import { once } from "node:events";
import { setImmediate as breathe } from "node:timers/promises";
import assert from "node:assert/strict";

// ── 1. A quick sender and a slow receiver ───────────────────────────────
const CHUNK = 16 * 1024, COUNT = 400;
function slowReceiver() {
  const s = { bytes: 0, stream: null as unknown as Writable };
  s.stream = new Writable({
    highWaterMark: 64 * 1024,
    write(c: Buffer, _e, done) { s.bytes += c.length; setImmediate(done); }, // one portion per round of the loop
  });
  return s;
}
async function ignoring() {
  const r = slowReceiver(); let peak = 0;
  for (let i = 0; i < COUNT; i++) { r.stream.write(Buffer.alloc(CHUNK)); peak = Math.max(peak, r.stream.writableLength); }
  r.stream.end();
  await once(r.stream, "finish");
  return { peak, bytes: r.bytes };
}
async function byHand() {
  const r = slowReceiver(); let peak = 0;
  for (let i = 0; i < COUNT; i++) {
    const more = r.stream.write(Buffer.alloc(CHUNK));
    peak = Math.max(peak, r.stream.writableLength);
    if (!more) await once(r.stream, "drain");
  }
  r.stream.end();
  await once(r.stream, "finish");
  return { peak, bytes: r.bytes };
}
async function withPipeline() {
  const r = slowReceiver(); let peak = 0;
  await pipeline(async function* () { for (let i = 0; i < COUNT; i++) { yield Buffer.alloc(CHUNK); peak = Math.max(peak, r.stream.writableLength); } }, r.stream);
  return { peak, bytes: r.bytes };
}
const kb = (n: number) => `${Math.round(n / 1024)} kB`.padStart(8);
for (const [name, run] of [["write() without looking", ignoring], ["waiting for drain", byHand], ["pipeline", withPipeline]] as const) {
  const { peak, bytes } = await run();
  assert.equal(bytes, COUNT * CHUNK); // all of them deliver everything
  console.log(`${name.padEnd(24)} most in the buffer: ${kb(peak)} of ${kb(bytes)}`);
  if (name.startsWith("write")) assert.ok(peak > 0.9 * bytes);
  else assert.ok(peak <= 64 * 1024 + CHUNK);
}

// ── 2. Errors: pipe leaves the source open, pipeline cleans up ──────────
const endless = () => new Readable({ read() { this.push(Buffer.alloc(1024)); } });
const breaking = () => { let n = 0; return new Writable({ write(_c, _e, done) { done(++n === 3 ? new Error("client has gone") : null); } }); };
const src1 = endless(), dst1 = breaking();
dst1.on("error", () => {});
src1.pipe(dst1);
await new Promise((r) => dst1.on("close", r)); // events.once() would reject because of the error
await breathe();
assert.equal(src1.destroyed, false); // this would be a file that stays open for ever
src1.destroy();
const src2 = endless();
await assert.rejects(pipeline(src2, breaking()), /client has gone/);
assert.equal(src2.destroyed, true);
console.log("\nafter an abort: pipe leaves the source open, pipeline closes it");

// ── 3. Portions end in the middle of lines and characters ───────────────
const people = ["Zoë", "Jürgen", "李雷", "🚀 Ada"];
const bytes = Buffer.from(people.map((name) => JSON.stringify({ name })).join("\n"));
async function* portions(size: number) { for (let i = 0; i < bytes.length; i += size) yield bytes.subarray(i, i + size); }
async function* lines(source: AsyncIterable<Uint8Array>) {
  const decoder = new TextDecoder();
  let rest = "";
  for await (const chunk of source) {
    const parts = (rest + decoder.decode(chunk, { stream: true })).split("\n"); // holds back half a character
    rest = parts.pop()!; // and we hold back half a line
    yield* parts;
  }
  rest += decoder.decode();
  if (rest) yield rest;
}
let naive = "";
for await (const c of portions(5)) naive += c.toString("utf8");
assert.ok(naive.includes("�")); // destroyed characters
for (let size = 1; size <= bytes.length; size++) {
  const names: string[] = [];
  for await (const l of lines(portions(size))) names.push((JSON.parse(l) as { name: string }).name);
  assert.deepEqual(names, people, `portions of ${size}`);
}
console.log("naive decoding:", naive.split("\n").find((l) => l.includes("\uFFFD")), "| with a decoder: correct for every size of portion");

// ── 4. A chain: 300,000 rows are created, filtered, compressed and counted ─
const ROWS = 300_000;
async function* orders() { for (let id = 1; id <= ROWS; id++) yield `${id},${id % 3 ? "paid" : "open"},${(id * 37) % 1000}\n`; }
async function* batches(source: AsyncIterable<string>, size = 500) { // many tiny portions are slow: put them together
  let part: string[] = [];
  for await (const row of source) { part.push(row); if (part.length === size) { yield part.join(""); part = []; } }
  if (part.length) yield part.join("");
}
const heapBefore = process.memoryUsage().heapUsed;
let compressed = 0, rows = 0, sum = 0, peakHeap = 0;
const gz = new PassThrough();
gz.on("data", (c: Buffer) => { compressed += c.length; });
await pipeline(batches(orders()), createGzip(), gz, createGunzip(), async (source: AsyncIterable<Buffer>) => {
  for await (const line of lines(source)) {
    const [, status, amount] = line.split(",");
    if (status === "paid") { rows++; sum += Number(amount); }
    if (rows % 10_000 === 0) peakHeap = Math.max(peakHeap, process.memoryUsage().heapUsed);
  }
});
assert.equal(rows, ROWS - Math.floor(ROWS / 3));
assert.ok(sum > 0 && compressed > 0);
console.log(`\n${ROWS} rows through gzip and back: ${rows} paid, ${kb(compressed).trim()} compressed, heap grew by at most ${((peakHeap - heapBefore) / 2 ** 20).toFixed(0)} MB`);

// ── 5. Limit the size while reading. Content-Length may be wrong. ───────
async function readLimited(source: AsyncIterable<Buffer>, max: number) {
  const parts: Buffer[] = []; let n = 0;
  for await (const c of source) { if ((n += c.length) > max) throw new Error("413"); parts.push(c); }
  return Buffer.concat(parts).toString("utf8"); // join first, then decode
}
assert.equal(await readLimited(Readable.from([bytes.subarray(0, 12), bytes.subarray(12)]), 1000), bytes.toString());
const attack = endless();
await assert.rejects(readLimited(attack, 10_000), /413/);
assert.equal(attack.destroyed, true); // leaving a for await loop closes the source
console.log("an endless body was stopped after 10 kB");
