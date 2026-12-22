/**
 * scrypt password hashing with versioned parameters and upgrade-on-login.
 * Run: npx tsx 02-authentication-authorization/02-password-hashing/code/password.ts
 */
import { randomBytes, scrypt as scryptCb, timingSafeEqual, type ScryptOptions } from "node:crypto";
import assert from "node:assert/strict";

const scrypt = (pw: string, salt: Buffer, len: number, o: ScryptOptions) =>
  new Promise<Buffer>((ok, no) => scryptCb(pw.normalize("NFKC"), salt, len, o, (e, k) => (e ? no(e) : ok(k))));

const CURRENT = { N: 2 ** 15, r: 8, p: 1 };
const opts = (c: typeof CURRENT): ScryptOptions => ({ ...c, maxmem: 256 * c.N * c.r });

export async function hashPassword(pw: string, cost = CURRENT): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, 32, opts(cost));
  return ["scrypt", cost.N, cost.r, cost.p, salt.toString("base64url"), key.toString("base64url")].join("$");
}

export async function verifyPassword(pw: string, stored: string) {
  const [, N, r, p, salt, hash] = stored.split("$");
  const cost = { N: +N, r: +r, p: +p };
  const expected = Buffer.from(hash, "base64url");
  const actual = await scrypt(pw, Buffer.from(salt, "base64url"), expected.length, opts(cost));
  const ok = timingSafeEqual(actual, expected);
  return { ok, needsRehash: ok && cost.N < CURRENT.N };
}

// Used when the user does not exist, so both failures take the same time
const DUMMY = await hashPassword("dummy");
const users = new Map<string, string>();
async function login(email: string, pw: string): Promise<boolean> {
  const stored = users.get(email);
  const { ok, needsRehash } = await verifyPassword(pw, stored ?? DUMMY);
  if (!stored || !ok) return false;
  if (needsRehash) users.set(email, await hashPassword(pw));
  return true;
}

users.set("ada@x.io", await hashPassword("correct horse", { N: 2 ** 12, r: 8, p: 1 })); // old, weak cost
assert.equal(await login("ada@x.io", "wrong"), false);
assert.equal(await login("nobody@x.io", "correct horse"), false);
assert.match(users.get("ada@x.io")!, /^scrypt\$4096\$/);
assert.equal(await login("ada@x.io", "correct horse"), true);
assert.match(users.get("ada@x.io")!, /^scrypt\$32768\$/); // upgraded silently
assert.notEqual(await hashPassword("same"), await hashPassword("same")); // salts differ

for (const e of [12, 13, 14, 15, 16]) {
  const t = performance.now();
  await hashPassword("x", { N: 2 ** e, r: 8, p: 1 });
  console.log(`N=2^${e}: ${(performance.now() - t).toFixed(0)} ms`);
}
