/**
 * Pictures without a library: read the size from the header, stop bombs, throw out metadata, and make thumbnails.
 * Teaching code for 8-bit RGB PNG. In production use sharp.
 * Run: npx tsx 10-search-file-handling/05-image-processing/code/images.ts
 */
import { crc32, deflateSync, inflateSync } from "node:zlib";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";

type Image = { width: number; height: number; data: Buffer }; // three bytes per pixel
const SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

// ── PNG: a signature, then chunks of length, type, data and checksum ────
function chunk(type: string, data: Buffer) {
  const body = Buffer.concat([Buffer.from(type, "latin1"), data]), out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}
function header(width: number, height: number) {
  const b = Buffer.alloc(13);
  b.writeUInt32BE(width, 0); b.writeUInt32BE(height, 4);
  b[8] = 8; b[9] = 2; // 8 bits, RGB
  return b;
}
function encode({ width, height, data }: Image, text?: string) {
  const raw = Buffer.alloc(height * (width * 3 + 1)); // each row starts with its filter, 0 = none
  for (let y = 0; y < height; y++) data.copy(raw, y * (width * 3 + 1) + 1, y * width * 3, (y + 1) * width * 3);
  return Buffer.concat([SIGNATURE, chunk("IHDR", header(width, height)), ...(text ? [chunk("tEXt", Buffer.from(text, "latin1"))] : []), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
function* chunks(png: Buffer) {
  if (!png.subarray(0, 8).equals(SIGNATURE)) throw new Error("not a PNG");
  for (let at = 8; at + 12 <= png.length; ) {
    const length = png.readUInt32BE(at), type = png.toString("latin1", at + 4, at + 8);
    if (at + 12 + length > png.length) throw new Error("cut off");
    if (crc32(png.subarray(at + 4, at + 8 + length)) !== png.readUInt32BE(at + 8 + length)) throw new Error(`checksum of ${type}`);
    yield { type, data: png.subarray(at + 8, at + 8 + length) };
    if (type === "IEND") return; // whatever comes after it does not belong to the picture
    at += 12 + length;
  }
}
/** Only the first 26 bytes are needed. Nothing is unpacked. */
function size(png: Buffer) {
  if (png.length < 26 || !png.subarray(0, 8).equals(SIGNATURE)) throw new Error("not a PNG");
  return { width: png.readUInt32BE(16), height: png.readUInt32BE(20) };
}
const MAX_PIXELS = 40_000_000;
function decode(png: Buffer): Image {
  const { width, height } = size(png);
  if (!width || !height || width * height > MAX_PIXELS) throw new Error(`${width} × ${height} is too many pixels`);
  const parts = [...chunks(png)];
  if (parts[0].type !== "IHDR" || parts[0].data[8] !== 8 || parts[0].data[9] !== 2 || parts[0].data[12] !== 0) throw new Error("only 8-bit RGB without interlacing");
  const row = width * 3, expected = height * (row + 1);
  const raw = inflateSync(Buffer.concat(parts.filter((p) => p.type === "IDAT").map((p) => p.data)), { maxOutputLength: expected }); // never more than the header promises
  if (raw.length !== expected) throw new Error("too little data");
  const data = Buffer.alloc(height * row);
  for (let y = 0; y < height; y++) for (let x = 0; x < row; x++) {
    const left = x >= 3 ? data[y * row + x - 3] : 0, up = y ? data[(y - 1) * row + x] : 0, corner = y && x >= 3 ? data[(y - 1) * row + x - 3] : 0;
    const p = left + up - corner, [a, b, c] = [left, up, corner].map((v) => Math.abs(p - v));
    const filter = raw[y * (row + 1)];
    if (filter > 4) throw new Error("unknown filter");
    data[y * row + x] = raw[y * (row + 1) + 1 + x] + [0, left, up, (left + up) >> 1, a <= b && a <= c ? left : b <= c ? up : corner][filter];
  }
  return { width, height, data };
}

// 1. Encode and decode give the same picture
const photo: Image = { width: 1200, height: 800, data: Buffer.alloc(1200 * 800 * 3) };
let seed = 1;
const noise = () => ((seed = (seed * 16807) % 2147483647) % 16); // like the grain of a camera. Without it, a PNG is unrealistically small
for (let i = 0; i < 1200 * 800; i++) { const x = i % 1200, y = Math.floor(i / 1200); photo.data.set([x * 0.19 + noise(), y * 0.29 + noise(), (((x >> 5) + (y >> 5)) % 2 ? 220 : 40) + noise()], i * 3); }
const original = encode(photo, "Comment\0GPS 48.1372 N, 11.5755 E");
assert.ok(decode(original).data.equals(photo.data));
console.log(`photo: ${photo.width} × ${photo.height}, ${(original.length / 1000).toFixed(0)} kB as PNG, ${(photo.data.length / 1e6).toFixed(1)} MB unpacked`);

// 2. The bomb: a tiny file with a huge picture
{
  const zeros = deflateSync(Buffer.alloc(30_000_000)); // repetition costs almost nothing
  const bomb = Buffer.concat([SIGNATURE, chunk("IHDR", header(50_000, 50_000)), chunk("IDAT", zeros), chunk("IEND", Buffer.alloc(0))]);
  const s = size(bomb);
  console.log(`\nbomb: ${(bomb.length / 1000).toFixed(0)} kB, claims ${s.width} × ${s.height}. Unpacked: ${(s.width * s.height * 3) / 1e9} GB`);
  assert.throws(() => decode(bomb), /too many pixels/);
  const liar = Buffer.concat([SIGNATURE, chunk("IHDR", header(10, 10)), chunk("IDAT", zeros), chunk("IEND", Buffer.alloc(0))]);
  assert.throws(() => decode(liar), { code: "ERR_BUFFER_TOO_LARGE" });
  console.log("refused by the header. One that claims 10 × 10 is refused while unpacking");
}

// 3. Re-encoding keeps the pixels and nothing else
const clean = encode(decode(original));
const attached = Buffer.concat([original, Buffer.from("<script>alert(1)</script>")]); // valid PNG with an appendix
console.log(`\nGPS position in the original: ${original.includes("GPS")}, after re-encoding: ${clean.includes("GPS")}`);
assert.ok(original.includes("GPS") && !clean.includes("GPS"));
assert.ok(!encode(decode(attached)).includes("<script>"));

// ── Making it smaller ───────────────────────────────────────────────────
/** nearest: take one pixel. average: take the mean of all pixels that end up in the new one. */
function resize(img: Image, width: number, how: "nearest" | "average"): Image {
  if (width >= img.width) return img; // never enlarge
  const height = Math.max(1, Math.round((img.height * width) / img.width)), data = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const [x0, x1] = [x, x + 1].map((v) => Math.floor((v * img.width) / width)), [y0, y1] = [y, y + 1].map((v) => Math.floor((v * img.height) / height));
    for (let c = 0; c < 3; c++) {
      let sum = 0, n = 0;
      if (how === "nearest") { sum = img.data[(y0 * img.width + x0) * 3 + c]; n = 1; }
      else for (let sy = y0; sy < y1; sy++) for (let sx = x0; sx < x1; sx++) { sum += img.data[(sy * img.width + sx) * 3 + c]; n++; }
      data[(y * width + x) * 3 + c] = Math.round(sum / n);
    }
  }
  return { width, height, data };
}
// 4. Fine stripes: black, white, black, white … from a distance, that is grey
{
  const stripes: Image = { width: 400, height: 4, data: Buffer.from(Array.from({ length: 400 * 4 * 3 }, (_, i) => (Math.floor(i / 3) % 2 ? 255 : 0))) };
  const [nearest, average] = (["nearest", "average"] as const).map((how) => resize(stripes, 100, how).data[0]);
  console.log(`\nblack and white stripes made smaller: nearest pixel ${nearest} (black), average ${average} (grey)`);
  assert.deepEqual([nearest, average], [0, 128]);
}

// 5. The variants for a web page. The name contains the content and the settings, so it can be cached for ever
console.log("\nvariants of the photo");
const id = createHash("sha256").update(original).digest("hex").slice(0, 12);
const variants = [1600, 800, 400, 100].map((w) => {
  const v = resize(photo, w, "average"), bytes = encode(v).length;
  console.log(`  images/${id}/w${v.width}.png`.padEnd(36) + `${v.width} × ${v.height}`.padEnd(13) + `${(bytes / 1000).toFixed(1)} kB`);
  return v.width;
});
assert.deepEqual(variants, [1200, 800, 400, 100]); // the first one was not enlarged
