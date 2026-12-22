/**
 * Negotiated compression plus a comparison of algorithms and inputs.
 * Run: npx tsx 01-http-fundamentals/13-compression/code/compression.ts
 */
import http from "node:http";
import zlib from "node:zlib";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import type { AddressInfo } from "node:net";

const json = Buffer.from(JSON.stringify(
  Array.from({ length: 2000 }, (_, i) => ({ id: i, name: `user ${i}`, active: i % 3 === 0, city: "Kochi" }))));

const pct = (out: number, size: number) => `${((1 - out / size) * 100).toFixed(1)}% saved`;
for (const [name, input] of [["json", json], ["random", randomBytes(json.length)]] as const) {
  console.log(`${name} (${input.length} bytes)`);
  console.log("  gzip ", pct(zlib.gzipSync(input).length, input.length));
  console.log("  br q5", pct(zlib.brotliCompressSync(input, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } }).length, input.length));
}

const server = http.createServer(async (req, res) => {
  const accepts = String(req.headers["accept-encoding"] ?? "");
  const encoder = /\bbr\b/.test(accepts) ? ["br", zlib.createBrotliCompress()] as const
    : /\bgzip\b/.test(accepts) ? ["gzip", zlib.createGzip()] as const : null;
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Vary", "Accept-Encoding");
  if (!encoder) return void res.end(json);
  res.setHeader("Content-Encoding", encoder[0]);
  await pipeline(Readable.from([json]), encoder[1], res);
});
await new Promise<void>((r) => server.listen(0, r));
const { port } = server.address() as AddressInfo;

// http.get shows the raw bytes; fetch would decompress for us
const size = (encoding: string) => new Promise<number>((resolve) =>
  http.get({ port, headers: { "accept-encoding": encoding } }, (res) => {
    let n = 0;
    res.on("data", (c) => (n += c.length)).on("end", () => resolve(n));
  }));
const [plain, gzip, br] = [await size("identity"), await size("gzip"), await size("br, gzip")];
console.log({ plain, gzip, br });
assert.equal(plain, json.length);
assert.ok(gzip < plain / 4 && br < plain / 4);
assert.throws(() => zlib.gunzipSync(zlib.gzipSync(Buffer.alloc(5_000_000)), { maxOutputLength: 1_000_000 })); // bomb stopped
server.close();
server.closeAllConnections();
