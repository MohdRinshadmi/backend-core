/**
 * A service that fetches URLs given by customers. Six ways in, and a fetch that closes them.
 * Run: npx tsx 08-security/07-ssrf/code/ssrf.ts
 */
import http from "node:http";
import { BlockList, isIP, type AddressInfo, type LookupFunction } from "node:net";
import assert from "node:assert/strict";

// ── A small pretend internet, so that the example needs no network
const PUBLIC = "93.184.215.14";
const network: Record<string, (path: string) => { status: number; location?: string; body: string }> = {
  [PUBLIC]: (path) => (path === "/redirect" ? { status: 302, location: "http://169.254.169.254/credentials", body: "" } : { status: 200, body: "a picture" }),
  "169.254.169.254": () => ({ status: 200, body: "CLOUD CREDENTIALS" }), // the metadata service of the cloud
  "127.0.0.1": () => ({ status: 200, body: "ADMIN PANEL" }),
};
let rebinds = 0;
const dns = (host: string): string[] => ({
  "images.example": [PUBLIC],
  "localhost": ["127.0.0.1"],
  "innocent.example": ["169.254.169.254"], // anyone may enter any address for their own domain
  "rebind.example": [rebinds++ % 2 ? "169.254.169.254" : PUBLIC], // first answer good, second bad
  "both.example": [PUBLIC, "127.0.0.1"],
})[host] ?? [];
const connect = (ip: string, path: string) => network[ip.replace("::ffff:7f00:1", "127.0.0.1")]?.(path) ?? { status: 502, body: "" };

// ── Which addresses are not public
const internal = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 4], ["240.0.0.0", 4]] as const)
  internal.addSubnet(net, bits, "ipv4");
const publicV6 = new BlockList();
publicV6.addSubnet("2000::", 3, "ipv6"); // for IPv6 the other way round: only this range is public
const embedsV4 = new BlockList(); // ranges that carry an IPv4 address inside: 6to4 and Teredo
embedsV4.addSubnet("2002::", 16, "ipv6");
embedsV4.addSubnet("2001::", 32, "ipv6");
const isPublic = (ip: string) => (isIP(ip) === 4 ? !internal.check(ip, "ipv4") : isIP(ip) === 6 && publicV6.check(ip, "ipv6") && !embedsV4.check(ip, "ipv6"));

// ── Three versions
type Fetcher = (url: string) => string;
const naive: Fetcher = (url) => {
  const u = new URL(url);
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const r = connect(isIP(host) ? host : dns(host)[0], u.pathname);
  return r.location ? naive(r.location) : r.body;
};
const blocklistOfNames: Fetcher = (url) => {
  if (/localhost|127\.0\.0\.1|169\.254\.169\.254/.test(url)) throw new Error("refused");
  return naive(url);
};
const safe = (url: string, hops = 3): string => {
  const u = new URL(url); // also turns 2130706433 and 0x7f.1 into 127.0.0.1
  if (!["http:", "https:"].includes(u.protocol) || u.username || !["", "80", "443"].includes(u.port)) throw new Error("refused: form of the URL");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const ips = isIP(host) ? [host] : dns(host); // ask once …
  if (!ips.length || !ips.every(isPublic)) throw new Error("refused: address is not public");
  const r = connect(ips[0], u.pathname); // … and connect to exactly the address that was checked
  if (!r.location) return r.body;
  if (hops === 0) throw new Error("refused: too many redirects");
  return safe(new URL(r.location, u).href, hops - 1); // every redirect is a new URL, with all checks
};

const attacks: Record<string, string> = {
  "direct": "http://169.254.169.254/credentials",
  "as a number": "http://2130706433/",
  "IPv6 spelling": "http://[::ffff:7f00:1]/",
  "own domain": "http://innocent.example/",
  "redirect": "http://images.example/redirect",
  "rebinding": "http://rebind.example/",
};
const secret = /CREDENTIALS|ADMIN/;
const attempt = (f: Fetcher, url: string) => {
  for (let i = 0; i < 2; i++) try { if (secret.test(f(url))) return "leaked"; } catch { /* refused */ } // twice, because of rebinding
  return "stopped";
};
console.log("attack".padEnd(16) + "naive".padEnd(10) + "list of names".padEnd(16) + "checked address");
const rows = Object.entries(attacks).map(([name, url]) => {
  const r = [attempt(naive, url), attempt(blocklistOfNames, url), attempt((u) => safe(u), url)];
  console.log(name.padEnd(16) + r[0].padEnd(10) + r[1].padEnd(16) + r[2]);
  return r;
});
assert.ok(rows.every((r) => r[0] === "leaked" && r[2] === "stopped"));
assert.equal(rows.filter((r) => r[1] === "leaked").length, 5); // only the direct one is caught
assert.equal(safe("http://images.example/cat.png"), "a picture");
assert.throws(() => safe("http://both.example/"), /not public/); // one bad address is enough
assert.throws(() => safe("file:///etc/passwd"), /form/);
assert.throws(() => safe("http://images.example:6379/"), /form/); // Redis does not speak HTTP, but it reads lines
for (const ip of ["10.1.2.3", "172.31.0.1", "192.168.1.1", "100.64.0.1", "0.0.0.0", "::1", "::", "fd00::1", "fe80::1", "::ffff:10.0.0.1", "64:ff9b::7f00:1", "2002:7f00:1::"]) assert.ok(!isPublic(ip), ip);
for (const ip of ["8.8.8.8", "172.32.0.1", "2606:4700::1111"]) assert.ok(isPublic(ip), ip);

// ── The same with real sockets: the check sits in the lookup, so there is no gap between checking and connecting
const admin = http.createServer((_req, res) => res.end("ADMIN PANEL"));
await new Promise<void>((r) => admin.listen(0, "127.0.0.1", r));
const { port } = admin.address() as AddressInfo;
let lookups = 0;
const guarded: LookupFunction = (_host, options, done) => {
  lookups++;
  const address = "127.0.0.1"; // what DNS answered. Really: dns.lookup(host, { all: true }, …)
  if (!isPublic(address)) return done(new Error("refused: address is not public"), "", 4);
  if (options.all) done(null, [{ address, family: 4 }]); else done(null, address, 4);
};
const get = (host: string, lookup?: LookupFunction) => new Promise<string>((resolve) =>
  http.get({ host, port, lookup, agent: false }, (res) => res.setEncoding("utf8").on("data", resolve)).on("error", (e) => resolve(e.message)));
assert.equal(await get("localhost"), "ADMIN PANEL");
assert.equal(await get("localhost", guarded), "refused: address is not public");
assert.equal(lookups, 1);
assert.equal(await get("127.0.0.1", guarded), "ADMIN PANEL"); // careful: for a literal address, Node never calls lookup
assert.equal(lookups, 1);
console.log("\nreal sockets: a guarded lookup refuses names, but literal addresses must be checked separately");
admin.close();
admin.closeAllConnections();
