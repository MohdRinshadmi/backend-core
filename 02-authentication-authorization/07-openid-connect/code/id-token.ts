/**
 * Validating an ID token, and matching accounts by (issuer, subject).
 * Teaching code: use openid-client or jose in production.
 * Run: npx tsx 02-authentication-authorization/07-openid-connect/code/id-token.ts
 */
import assert from "node:assert/strict";
import { createPublicKey, generateKeyPairSync, randomUUID, sign, verify, type JsonWebKey, type KeyObject } from "node:crypto";

type Claims = { iss: string; sub: string; aud: string; exp: number; nonce?: string; email?: string; email_verified?: boolean };
const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");

/** A provider: signs ID tokens and publishes its public keys. */
class Provider {
  private kid = randomUUID();
  private keys: { privateKey: KeyObject; publicKey: KeyObject } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  constructor(readonly issuer: string) {}
  jwks(): (JsonWebKey & { kid: string })[] {
    return [{ ...this.keys.publicKey.export({ format: "jwk" }), kid: this.kid }];
  }
  idToken(claims: Omit<Claims, "iss" | "exp"> & { exp?: number }): string {
    const input = `${b64({ alg: "ES256", kid: this.kid })}.${b64({ exp: Date.now() / 1000 + 300, ...claims, iss: this.issuer })}`;
    return `${input}.${sign("sha256", Buffer.from(input), { key: this.keys.privateKey, dsaEncoding: "ieee-p1363" }).toString("base64url")}`;
  }
}

function validate(token: string, provider: Provider, clientId: string, nonce: string): Claims {
  const [h, p, s] = token.split(".");
  const header = JSON.parse(Buffer.from(h, "base64url").toString());
  if (header.alg !== "ES256") throw new Error("unexpected algorithm");
  const jwk = provider.jwks().find((k) => k.kid === header.kid);
  if (!jwk) throw new Error("unknown key"); // a real client would refresh the JWKS once here
  const key = createPublicKey({ key: jwk, format: "jwk" });
  if (!verify("sha256", Buffer.from(`${h}.${p}`), { key, dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url"))) throw new Error("bad signature");
  const c = JSON.parse(Buffer.from(p, "base64url").toString()) as Claims;
  if (c.iss !== provider.issuer) throw new Error("wrong issuer");
  if (c.aud !== clientId) throw new Error("wrong audience");
  if (!(c.exp > Date.now() / 1000)) throw new Error("expired");
  if (c.nonce !== nonce) throw new Error("wrong nonce");
  return c;
}

const google = new Provider("https://accounts.google.example");
const careless = new Provider("https://careless.example"); // lets anyone claim any email
const good = { sub: "1101", aud: "my-app", nonce: "n1", email: "ada@x.io", email_verified: true };

assert.equal(validate(google.idToken(good), google, "my-app", "n1").sub, "1101");
const bad: [string, () => unknown][] = [
  ["made for another app", () => validate(google.idToken({ ...good, aud: "quiz-game" }), google, "my-app", "n1")],
  ["replayed from an earlier login", () => validate(google.idToken(good), google, "my-app", "n2")],
  ["expired", () => validate(google.idToken({ ...good, exp: 1 }), google, "my-app", "n1")],
  ["signed by another provider", () => validate(careless.idToken(good), google, "my-app", "n1")],
  ["edited", () => { const [h, , s] = google.idToken(good).split("."); return validate(`${h}.${b64({ ...good, sub: "1", iss: google.issuer, exp: 9e9 })}.${s}`, google, "my-app", "n1"); }],
];
for (const [name, attempt] of bad) {
  assert.throws(attempt);
  try { attempt(); } catch (e) { console.log(`refused: ${name.padEnd(32)} ${(e as Error).message}`); }
}

// Matching accounts
type User = { id: number; email?: string };
const users: User[] = [];
const identities = new Map<string, User>();
const byEmail = (c: Claims) => users.find((u) => u.email === c.email); // tempting, and wrong
function login(c: Claims): User {
  const key = JSON.stringify([c.iss, c.sub]);
  let user = identities.get(key);
  if (!user) {
    user = { id: users.length + 1, email: c.email };
    users.push(user);
    identities.set(key, user);
  }
  return user;
}
const ada = login(validate(google.idToken(good), google, "my-app", "n1"));
assert.equal(login(validate(google.idToken({ ...good, email: "new@x.io" }), google, "my-app", "n1")), ada); // survives an email change

const attack = validate(careless.idToken({ ...good, sub: "666" }), careless, "my-app", "n1"); // a valid token, stolen email
assert.equal(byEmail(attack), ada); // matching by email would hand over ada's account
assert.notEqual(login(attack), ada);
console.log("matching by (iss, sub) stopped a takeover that matching by email would have allowed");
