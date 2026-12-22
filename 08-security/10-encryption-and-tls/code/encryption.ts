/**
 * Encrypting data at rest: authenticated, bound to its place, with keys that can be changed. Then TLS in both directions.
 * Run: npx tsx 08-security/10-encryption-and-tls/code/encryption.ts
 */
import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import https from "node:https";
import type { AddressInfo } from "node:net";
import type { TLSSocket } from "node:tls";
import assert from "node:assert/strict";
import { selfSigned } from "../../../01-http-fundamentals/02-https/code/cert.ts";

// 1. AES-256-GCM. Layout of the result: nonce (12) | tag (16) | ciphertext
function seal(key: Buffer, plain: Buffer | string, context: string, nonce = randomBytes(12)) {
  const c = createCipheriv("aes-256-gcm", key, nonce).setAAD(Buffer.from(context));
  const body = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([nonce, c.getAuthTag(), body]);
}
function open(key: Buffer, sealed: Buffer, context: string) {
  const d = createDecipheriv("aes-256-gcm", key, sealed.subarray(0, 12), { authTagLength: 16 }).setAAD(Buffer.from(context)).setAuthTag(sealed.subarray(12, 28));
  return Buffer.concat([d.update(sealed.subarray(28)), d.final()]); // final() throws if anything was changed
}
const key = randomBytes(32);
const iban = seal(key, "DE89 3704 0044", "customer:1:iban");
assert.equal(open(key, iban, "customer:1:iban").toString(), "DE89 3704 0044");
assert.notDeepEqual(seal(key, "same", "x"), seal(key, "same", "x")); // same text, different result each time

const changed = Buffer.from(iban);
changed[30] ^= 1;
assert.throws(() => open(key, changed, "customer:1:iban"));
assert.throws(() => open(key, iban, "customer:2:iban")); // copied into another customer's row
console.log("GCM: a changed bit and a value moved to another row are both noticed");

// 2. Encryption without a tag: the attacker changes the content without knowing the key
const nonce = randomBytes(16);
const ctr = createCipheriv("aes-256-ctr", key, nonce);
const order = Buffer.concat([ctr.update("pay 0100 to bob"), ctr.final()]);
order[4] ^= "0".charCodeAt(0) ^ "9".charCodeAt(0);
console.log("CTR without a tag:", createDecipheriv("aes-256-ctr", key, nonce).update(order).toString());
assert.equal(createDecipheriv("aes-256-ctr", key, nonce).update(order).toString(), "pay 9100 to bob");

// 3. ECB shows patterns, and a repeated nonce shows the difference of two texts
const ecb = createCipheriv("aes-256-ecb", key, null);
const blocks = Buffer.concat([ecb.update("SALARY: 00050000SALARY: 00050000"), ecb.final()]);
assert.deepEqual(blocks.subarray(0, 16), blocks.subarray(16, 32)); // equal input, equal output
const twice = randomBytes(12); // the mistake
const [a, b] = ["attack at dawn", "defend at noon"].map((t) => seal(key, t, "", twice).subarray(28));
const known = Buffer.from("attack at dawn");
const other = Buffer.from(a.map((x, i) => x ^ b[i] ^ known[i])); // without the key!
console.log("nonce used twice: who knows one text reads the other:", other.toString());
assert.equal(other.toString(), "defend at noon");

// 4. Envelope: a data key for each record, encrypted with a main key. Changing the main key is then cheap
const mainKeys = new Map([[1, randomBytes(32)]]); // really in a KMS, and it never leaves it
let current = 1;
interface Stored { v: number; wrappedKey: Buffer; data: Buffer }
const store = (id: string, text: string): Stored => { const dataKey = randomBytes(32); return { v: current, wrappedKey: seal(mainKeys.get(current)!, dataKey, id), data: seal(dataKey, text, id) }; };
const dataKeyOf = (id: string, s: Stored) => { const k = mainKeys.get(s.v); if (!k) throw new Error("key destroyed"); return open(k, s.wrappedKey, id); };
const load = (id: string, s: Stored) => open(dataKeyOf(id, s), s.data, id).toString();
const rewrap = (id: string, s: Stored): Stored => ({ v: current, wrappedKey: seal(mainKeys.get(current)!, dataKeyOf(id, s), id), data: s.data });

const report = "x".repeat(1_000_000);
let record = store("doc:1", report);
const forgotten = store("doc:2", "not rewrapped");
mainKeys.set(2, randomBytes(32));
current = 2;
assert.equal(load("doc:1", record), report); // old records stay readable
const before = record.data;
record = rewrap("doc:1", record);
mainKeys.delete(1);
assert.equal(load("doc:1", record), report);
assert.equal(record.data, before); // the big part was never touched
assert.throws(() => load("doc:2", forgotten), /destroyed/); // destroying a key is deleting the data
console.log(`envelope: changed the main key by writing ${record.wrappedKey.length} bytes instead of ${record.data.length.toLocaleString("en")}`);

// 5. Searching encrypted data: a keyed fingerprint beside it
const indexKey = randomBytes(32);
const fingerprint = (email: string) => createHmac("sha256", indexKey).update(email.trim().toLowerCase()).digest("hex");
const rows = ["ada@example.com", "bob@example.com"].map((email, id) => ({ find: fingerprint(email), email: seal(key, email, `user:${id}`) }));
assert.equal(rows.findIndex((r) => r.find === fingerprint(" Bob@Example.com")), 1);

// 6. TLS in both directions: the client shows a certificate too (mTLS)
const [serverId, worker, stranger] = ["localhost", "worker", "stranger"].map((n) => selfSigned(n));
const server = https.createServer({ key: serverId.key, cert: serverId.cert, ca: worker.cert, requestCert: true, rejectUnauthorized: true, minVersion: "TLSv1.3" },
  (req, res) => res.end(`hello ${(req.socket as TLSSocket).getPeerCertificate().subject.CN}`));
server.on("tlsClientError", () => {}); // refused clients
await new Promise<void>((r) => server.listen(0, r));
const get = (o: https.RequestOptions) => new Promise<string>((resolve) =>
  https.get({ host: "localhost", port: (server.address() as AddressInfo).port, agent: false, ca: serverId.cert, ...o }, (res) => res.setEncoding("utf8").on("data", resolve)).on("error", () => resolve("refused")));
assert.equal(await get({ key: worker.key, cert: worker.cert }), "hello worker");
assert.equal(await get({ key: stranger.key, cert: stranger.cert }), "refused");
assert.equal(await get({}), "refused");

// 7. Switched-off checking: encrypted, but with whom?
const attacker = https.createServer({ key: stranger.key, cert: stranger.cert }, (_req, res) => res.end("give me your password"));
await new Promise<void>((r) => attacker.listen(0, r));
const port = (attacker.address() as AddressInfo).port;
assert.equal(await get({ port }), "refused");
assert.equal(await get({ port, rejectUnauthorized: false }), "give me your password");
console.log("mTLS: only the known worker gets in. rejectUnauthorized: false talks to anybody");
for (const s of [server, attacker]) { s.close(); s.closeAllConnections(); }
