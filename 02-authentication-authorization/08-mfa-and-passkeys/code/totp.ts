/**
 * TOTP (RFC 6238) from scratch, checked against the RFC's own test values.
 * Run: npx tsx 02-authentication-authorization/08-mfa-and-passkeys/code/totp.ts
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import assert from "node:assert/strict";

function hotp(secret: Buffer, counter: number, digits = 6): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const mac = createHmac("sha1", secret).update(msg).digest();
  const offset = mac[mac.length - 1] & 0x0f;
  const n = mac.readUInt32BE(offset) & 0x7fffffff;
  return String(n % 10 ** digits).padStart(digits, "0");
}
const step = (ms: number) => Math.floor(ms / 1000 / 30);

/** Returns the matched counter (store it as the new lastUsed), or null. */
function verify(secret: Buffer, code: string, lastUsed: number, now = Date.now()): number | null {
  for (const drift of [0, -1, 1]) {
    const c = step(now) + drift;
    if (c <= lastUsed) continue; // already spent
    const expected = hotp(secret, c);
    if (code.length === expected.length && timingSafeEqual(Buffer.from(code), Buffer.from(expected))) return c;
  }
  return null;
}

function base32(buf: Buffer): string {
  const bits = [...buf].map((b) => b.toString(2).padStart(8, "0")).join("");
  return (bits.match(/.{1,5}/g) ?? []).map((b) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"[parseInt(b.padEnd(5, "0"), 2)]).join("");
}

// RFC 6238 Appendix B (SHA-1, 8 digits)
const rfc = Buffer.from("12345678901234567890");
assert.equal(hotp(rfc, step(59_000), 8), "94287082");
assert.equal(hotp(rfc, step(1_111_111_109_000), 8), "07081804");
assert.equal(hotp(rfc, step(2_000_000_000_000), 8), "69279037");

const secret = randomBytes(20);
const now = Date.now();
const code = hotp(secret, step(now));
const used = verify(secret, code, 0, now);
assert.ok(used);
assert.equal(verify(secret, code, used, now), null);      // replay blocked
assert.ok(verify(secret, code, 0, now + 30_000));         // one step of drift allowed
assert.equal(verify(secret, code, 0, now + 90_000), null); // too old
console.log("RFC vectors match. Add this to an authenticator app:");
console.log(`otpauth://totp/Demo:ada?secret=${base32(secret)}&issuer=Demo   now: ${code}`);
