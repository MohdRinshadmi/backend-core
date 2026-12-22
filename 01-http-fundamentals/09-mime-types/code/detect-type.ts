/**
 * Extension, declared type and real type compared, with an upload policy on top.
 * Run: npx tsx 01-http-fundamentals/09-mime-types/code/detect-type.ts
 */
import assert from "node:assert/strict";
import path from "node:path";

const BY_EXTENSION: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".gif": "image/gif", ".svg": "image/svg+xml", ".pdf": "application/pdf",
};
export const typeFromName = (file: string) =>
  BY_EXTENSION[path.extname(file).toLowerCase()] ?? "application/octet-stream"; // downloads, never renders

const SIGNATURES: [string, number[]][] = [
  ["image/png", [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]],
  ["image/jpeg", [0xff, 0xd8, 0xff]],
  ["image/gif", [0x47, 0x49, 0x46, 0x38]], // GIF8
  ["application/pdf", [0x25, 0x50, 0x44, 0x46, 0x2d]], // %PDF-
  ["application/zip", [0x50, 0x4b, 0x03, 0x04]], // also .docx, .xlsx, .jar
];
export const detectType = (buf: Buffer): string | null =>
  SIGNATURES.find(([, sig]) => sig.every((b, i) => buf[i] === b))?.[0] ?? null;

const ALLOWED = new Set(["image/png", "image/jpeg", "image/gif"]);
function checkUpload(name: string, declared: string, data: Buffer): { ok: boolean; reason: string } {
  const real = detectType(data);
  if (!real || !ALLOWED.has(real)) return { ok: false, reason: `content is ${real ?? "unrecognised"}` };
  if (real !== declared) return { ok: false, reason: `declared ${declared}, but content is ${real}` };
  if (typeFromName(name) !== real) return { ok: false, reason: `extension does not match ${real}` };
  return { ok: true, reason: real };
}

const png = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex");
const cases: [string, string, Buffer, boolean][] = [
  ["cat.png", "image/png", png, true],
  ["cat.png", "image/png", Buffer.from("<script>alert(1)</script>"), false], // a page posing as a picture
  ["cat.html", "image/png", png, false], // would be served as HTML later
  ["cat.jpg", "image/jpeg", png, false],
  ["logo.svg", "image/svg+xml", Buffer.from("<svg onload='alert(1)'/>"), false], // SVG can run scripts
  ["cv.docx", "application/zip", Buffer.from("504b0304", "hex"), false],
];
for (const [name, declared, data, expected] of cases) {
  const r = checkUpload(name, declared, data);
  console.log(`${r.ok ? "accept" : "refuse"} ${name.padEnd(9)} ${r.reason}`);
  assert.equal(r.ok, expected);
}
assert.equal(typeFromName("data.unknown"), "application/octet-stream");

// A signature is evidence, not proof: this is accepted although it is mostly JavaScript.
const polyglot = Buffer.from("GIF89a=0;alert(1)");
assert.equal(checkUpload("x.gif", "image/gif", polyglot).ok, true);
console.log("a GIF/JavaScript polyglot passed the check, so re-encode images and send nosniff as well");
