/**
 * A small S3: flat keys, prefixes, atomic writes, conditional writes, and presigned URLs with the real signature (SigV4).
 * The signature is checked against the example in the AWS documentation.
 * Run: npx tsx 10-search-file-handling/02-object-storage/code/object-store.ts
 */
import http from "node:http";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { once } from "node:events";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

const sha256 = (data: string | Buffer) => createHash("sha256").update(data).digest("hex");
const hmac = (key: string | Buffer, data: string) => createHmac("sha256", key).update(data).digest();
/** Percent-encoding as AWS wants it: stricter than encodeURIComponent. */
const encode = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

// ── Presigned URLs: anybody who has the URL may do exactly this one thing, for a while ──
type Sign = { method: string; host: string; key: string; expires: number; date: Date; id: string; secret: string; region: string; headers?: Record<string, string> };
function presign({ method, host, key, expires, date, id, secret, region, headers = {} }: Sign) {
  const time = date.toISOString().replace(/[-:]|\.\d{3}/g, ""), day = time.slice(0, 8);
  const scope = `${day}/${region}/s3/aws4_request`;
  const all = Object.entries({ host, ...headers }).map(([k, v]) => [k.toLowerCase(), v.trim()]).sort(([a], [b]) => (a < b ? -1 : 1));
  const signedHeaders = all.map(([k]) => k).join(";");
  const query = Object.entries({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256", "X-Amz-Credential": `${id}/${scope}`, "X-Amz-Date": time, "X-Amz-Expires": String(expires), "X-Amz-SignedHeaders": signedHeaders,
  }).map(([k, v]) => `${encode(k)}=${encode(v)}`).sort().join("&");
  const path = "/" + key.split("/").map(encode).join("/");
  const request = [method, path, query, ...all.map(([k, v]) => `${k}:${v}`), "", signedHeaders, "UNSIGNED-PAYLOAD"].join("\n");
  const toSign = ["AWS4-HMAC-SHA256", time, scope, sha256(request)].join("\n");
  const signingKey = [region, "s3", "aws4_request"].reduce<Buffer>((k, part) => hmac(k, part), hmac(`AWS4${secret}`, day));
  return `${path}?${query}&X-Amz-Signature=${hmac(signingKey, toSign).toString("hex")}`;
}

// 1. The example from the AWS documentation
const example = presign({
  method: "GET", host: "examplebucket.s3.amazonaws.com", key: "test.txt", expires: 86_400, date: new Date("2013-05-24T00:00:00Z"),
  id: "AKIAIOSFODNN7EXAMPLE", secret: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY", region: "us-east-1",
});
assert.match(example, /X-Amz-Signature=aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404$/);
console.log("signature: the same as in the AWS documentation");

// ── The store: a map from key to object. There are no folders ───────────
type Obj = { body: Buffer; type: string; etag: string };
class Store {
  objects = new Map<string, Obj>();
  put(key: string, body: Buffer, type: string, onlyIfNew = false) {
    if (onlyIfNew && this.objects.has(key)) return 412;
    this.objects.set(key, { body, type, etag: `"${createHash("md5").update(body).digest("hex")}"` }); // as a whole: nobody ever sees half an object
    return 200;
  }
  /** "Folders" arise only here: keys are cut at the next delimiter. */
  list(prefix = "", delimiter = "") {
    const keys: string[] = [], folders = new Set<string>();
    for (const key of [...this.objects.keys()].sort()) {
      if (!key.startsWith(prefix)) continue;
      const cut = delimiter ? key.indexOf(delimiter, prefix.length) : -1;
      if (cut < 0) keys.push(key); else folders.add(key.slice(0, cut + 1));
    }
    return { keys, folders: [...folders] };
  }
}
const store = new Store();
const ACCESS = { id: "AKIDEXAMPLE", secret: "not-a-real-secret", region: "eu-central-1" };
let now = Date.parse("2027-01-11T09:00:00Z");

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url!, `http://${req.headers.host}`), q = url.searchParams, key = decodeURIComponent(url.pathname.slice(1));
  // build the signature again from what has really arrived, and compare
  const date = new Date((q.get("X-Amz-Date") ?? "").replace(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z$/, "$1-$2-$3T$4:$5:$6Z"));
  const names = (q.get("X-Amz-SignedHeaders") ?? "").split(";").filter((h) => h && h !== "host");
  const refuse = (code: string) => { req.resume(); res.writeHead(403).end(code); };
  if (Number.isNaN(+date)) return refuse("AccessDenied");
  const expected = presign({ method: req.method!, host: req.headers.host!, key, expires: Number(q.get("X-Amz-Expires")), date, ...ACCESS, headers: Object.fromEntries(names.map((h) => [h, String(req.headers[h] ?? "")])) });
  const [a, b] = [expected, `${url.pathname}${url.search}`].map((s) => createHash("sha256").update(s).digest());
  if (!timingSafeEqual(a, b)) return refuse("SignatureDoesNotMatch");
  if (now > +date + Number(q.get("X-Amz-Expires")) * 1000) return refuse("Request has expired");

  if (req.method === "PUT") {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    return res.writeHead(store.put(key, Buffer.concat(chunks), req.headers["content-type"] ?? "application/octet-stream", req.headers["if-none-match"] === "*")).end();
  }
  const o = store.objects.get(key);
  return o ? res.writeHead(200, { "content-type": o.type, etag: o.etag }).end(o.body) : res.writeHead(404).end();
});
await once(server.listen(0, "127.0.0.1"), "listening");
const host = `127.0.0.1:${(server.address() as AddressInfo).port}`;
const link = (method: string, key: string, expires: number, headers?: Record<string, string>) => `http://${host}${presign({ method, host, key, expires, date: new Date(now), ...ACCESS, headers })}`;
const status = async (url: string, init?: RequestInit) => { const r = await fetch(url, init), t = await r.text(); return `${r.status}${r.status === 403 ? ` ${t}` : ""}`; };

// 2. What a presigned URL allows, and what not
const type = { "content-type": "image/png" };
const put = link("PUT", "users/7/avatar ü.png", 300, type);
const tries: [string, string][] = [
  ["PUT as signed", await status(put, { method: "PUT", headers: type, body: "png" })],
  ["PUT, other type", await status(put, { method: "PUT", headers: { "content-type": "text/html" }, body: "<script>" })],
  ["PUT, other key", await status(put.replace("users/7", "users/8"), { method: "PUT", headers: type, body: "png" })],
  ["GET with the PUT link", await status(put, { headers: type })],
  ["GET with its own link", await status(link("GET", "users/7/avatar ü.png", 300))],
  ["longer expiry written in", await status(link("GET", "users/7/avatar ü.png", 300).replace("Expires=300", "Expires=999999"))],
];
const get = link("GET", "users/7/avatar ü.png", 300);
now += 301_000;
tries.push(["after 301 of 300 s", await status(get)]);
console.log("\npresigned URL");
for (const [what, result] of tries) console.log(`  ${what.padEnd(26)} ${result}`);
assert.deepEqual(tries.map(([, r]) => r.slice(0, 3)), ["200", "403", "403", "403", "200", "403", "403"]);

// 3. No folders, only prefixes
for (const key of ["invoices/2026/12/a.pdf", "invoices/2027/01/b.pdf", "invoices/2027/01/c.pdf", "invoices/index.json"]) store.put(key, Buffer.from(key), "application/pdf");
const { keys, folders } = store.list("invoices/", "/");
console.log(`\nlist "invoices/" with "/": folders ${folders.join(", ")}   objects ${keys.join(", ")}`);
assert.deepEqual([folders, keys], [["invoices/2026/", "invoices/2027/"], ["invoices/index.json"]]);
assert.equal(store.list("invoices/2027/01/").keys.length, 2);

// 4. The hash of the content as a key: the same file is stored once, and can be cached for ever
const before = store.objects.size;
const add = (body: string) => { const key = `blobs/${sha256(body)}`; return [key, store.put(key, Buffer.from(body), "image/png", true)] as const; };
const results = [add("cat picture"), add("cat picture"), add("dog picture")];
console.log(`\nthree uploads, two of them equal: ${store.objects.size - before} objects, answers ${results.map(([, s]) => s).join(", ")}`);
assert.deepEqual(results.map(([, s]) => s), [200, 412, 200]);
assert.equal(results[0][0], results[1][0]);

server.close();
server.closeAllConnections();
