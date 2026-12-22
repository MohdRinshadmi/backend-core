/**
 * JWT sign/verify from scratch (ES256), plus the attacks it must reject.
 * Teaching code: use a maintained library such as jose in production.
 * Run: npx tsx 02-authentication-authorization/04-jwt/code/jwt.ts
 */
import { createHmac, createSign, createVerify, generateKeyPairSync, type KeyObject } from "node:crypto";
import assert from "node:assert/strict";

type Claims = { iss: string; sub: string; aud: string; exp: number; [k: string]: unknown };
const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
const dec = (s: string) => JSON.parse(Buffer.from(s, "base64url").toString());

const keys = new Map<string, { privateKey: KeyObject; publicKey: KeyObject }>();
keys.set("2026-01", generateKeyPairSync("ec", { namedCurve: "P-256" }));

export function sign(claims: Claims, kid: string): string {
  const input = `${enc({ alg: "ES256", typ: "JWT", kid })}.${enc(claims)}`;
  const sig = createSign("sha256").update(input).sign({ key: keys.get(kid)!.privateKey, dsaEncoding: "ieee-p1363" });
  return `${input}.${sig.toString("base64url")}`;
}

export function verify(token: string, expect: { iss: string; aud: string }, now = Date.now() / 1000): Claims {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("malformed");
  const [h, p, s] = parts;
  const header = dec(h);
  if (header.alg !== "ES256") throw new Error("algorithm not allowed"); // we decide, not the token
  const key = keys.get(header.kid);
  if (!key) throw new Error("unknown key");
  const ok = createVerify("sha256").update(`${h}.${p}`)
    .verify({ key: key.publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url"));
  if (!ok) throw new Error("bad signature");
  const c: Claims = dec(p); // only trusted from here on
  if (typeof c.exp !== "number" || now > c.exp + 30) throw new Error("expired");
  if (c.iss !== expect.iss) throw new Error("wrong issuer");
  if (c.aud !== expect.aud) throw new Error("wrong audience");
  return c;
}

const expect = { iss: "https://auth.example", aud: "orders-api" };
const claims: Claims = { ...expect, sub: "42", role: "user", exp: Math.floor(Date.now() / 1000) + 600 };
const token = sign(claims, "2026-01");
console.log(token);
assert.equal(verify(token, expect).sub, "42");

const [h, p, s] = token.split(".");
const forged = enc({ ...claims, role: "admin" });
assert.throws(() => verify(`${h}.${forged}.${s}`, expect), /bad signature/);
assert.throws(() => verify(`${enc({ alg: "none" })}.${forged}.`, expect), /algorithm/);
const pem = keys.get("2026-01")!.publicKey.export({ type: "spki", format: "pem" });
const input = `${enc({ alg: "HS256", kid: "2026-01" })}.${forged}`;
assert.throws(() => verify(`${input}.${createHmac("sha256", pem).update(input).digest("base64url")}`, expect), /algorithm/);
assert.throws(() => verify(token, { ...expect, aud: "payments-api" }), /audience/);
assert.throws(() => verify(token, expect, claims.exp + 31), /expired/);

keys.set("2026-02", generateKeyPairSync("ec", { namedCurve: "P-256" })); // rotation: both keys verify
assert.equal(verify(sign(claims, "2026-02"), expect).sub, "42");
assert.equal(verify(token, expect).sub, "42");
console.log("rejected: edited payload, alg none, alg confusion, wrong audience, expired; key rotation works");
