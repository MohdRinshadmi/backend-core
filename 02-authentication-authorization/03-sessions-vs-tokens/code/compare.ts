/**
 * Revocation and stale data: sessions and self-contained tokens side by side.
 * Run: npx tsx 02-authentication-authorization/03-sessions-vs-tokens/code/compare.ts
 */
import assert from "node:assert/strict";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

type Role = "admin" | "member";
const users = new Map([[42, { role: "admin" as Role, active: true, validAfter: 0 }]]);
let now = 1_000_000; // seconds, simulated
let lookups = 0;
const findUser = (id: number) => { lookups++; return users.get(id); };

// Session: the credential is a reference
const sessions = new Map<string, number>();
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
function createSession(userId: number) {
  const id = randomBytes(32).toString("base64url");
  sessions.set(hash(id), userId);
  return id;
}
function checkSession(id: string): Role | null {
  const userId = sessions.get(hash(id));
  const user = userId !== undefined && findUser(userId);
  return user && user.active ? user.role : null; // live data
}

// Token: the credential is the data
const KEY = randomBytes(32);
const mac = (s: string) => createHmac("sha256", KEY).update(s).digest();
function createToken(userId: number, ttl: number) {
  const body = Buffer.from(JSON.stringify({ sub: userId, role: users.get(userId)!.role, iat: now, exp: now + ttl })).toString("base64url");
  return `${body}.${mac(body).toString("base64url")}`;
}
function readToken(token: string): { sub: number; role: Role; iat: number; exp: number } | null {
  const [body, sig = ""] = token.split(".");
  const given = Buffer.from(sig, "base64url"), expected = mac(body);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const claims = JSON.parse(Buffer.from(body, "base64url").toString());
  return now < claims.exp ? claims : null;
}
const checkToken = (t: string): Role | null => readToken(t)?.role ?? null; // no lookup: data as of issue time
function checkTokenWithCutoff(t: string): Role | null {
  const claims = readToken(t);
  const user = claims && findUser(claims.sub);
  return user && claims.iat >= user.validAfter ? claims.role : null;
}

const sid = createSession(42);
const token = createToken(42, 600); // ten minutes
console.log(`credential size: session ${sid.length} bytes, token ${token.length} bytes`);
const show = (label: string) => {
  const r = { session: checkSession(sid), token: checkToken(token), "token + cutoff": checkTokenWithCutoff(token) };
  console.log(label.padEnd(22), r);
  return r;
};

assert.deepEqual(Object.values(show("logged in")), ["admin", "admin", "admin"]);
lookups = 0;
for (let i = 0; i < 100; i++) checkToken(token);
assert.equal(lookups, 0); // the advantage of tokens
for (let i = 0; i < 100; i++) checkSession(sid);
assert.equal(lookups, 100);

users.get(42)!.role = "member";
assert.deepEqual(Object.values(show("demoted")), ["member", "admin", "admin"]); // tokens are out of date

now += 60;
users.get(42)!.active = false;
users.get(42)!.validAfter = now; // "every token issued before this moment is void"
assert.deepEqual(Object.values(show("fired")), [null, "admin", null]);

now += 600;
assert.equal(show("ten minutes later").token, null); // expiry finally does it
console.log("the token stayed valid until it expired, so keep lifetimes short");
