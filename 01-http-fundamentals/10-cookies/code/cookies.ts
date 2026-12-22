/**
 * Cookies by hand: serialise, parse, sign, verify.
 * Run: npx tsx 01-http-fundamentals/10-cookies/code/cookies.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { AddressInfo } from "node:net";

const SECRET = process.env.COOKIE_SECRET ?? "dev-only-secret";
const mac = (v: string) => createHmac("sha256", SECRET).update(v).digest("base64url");
export const sign = (v: string) => `${v}.${mac(v)}`;
export function unsign(signed: string | undefined): string | null {
  const i = signed?.lastIndexOf(".") ?? -1;
  if (!signed || i < 0) return null;
  const value = signed.slice(0, i);
  const given = Buffer.from(signed.slice(i + 1)), expected = Buffer.from(mac(value));
  return given.length === expected.length && timingSafeEqual(given, expected) ? value : null;
}

type Options = { maxAge?: number; path?: string; httpOnly?: boolean; secure?: boolean; sameSite?: "Strict" | "Lax" | "None" };
export function serialize(name: string, value: string, o: Options = {}): string {
  if (!/^[\w!#$%&'*+.^`|~-]+$/.test(name)) throw new Error("invalid cookie name");
  if (o.sameSite === "None" && !o.secure) throw new Error("SameSite=None requires Secure");
  return [
    `${name}=${encodeURIComponent(value)}`, // encoding also neutralises ; and newlines
    `Path=${o.path ?? "/"}`,
    o.maxAge !== undefined && `Max-Age=${o.maxAge}`,
    (o.httpOnly ?? true) && "HttpOnly", // safe by default; you must opt out
    o.secure && "Secure",
    `SameSite=${o.sameSite ?? "Lax"}`,
  ].filter(Boolean).join("; ");
}
export function parse(header = ""): Record<string, string> {
  const out: Record<string, string> = Object.create(null); // no inherited keys such as "constructor"
  for (const pair of header.split(";")) {
    const i = pair.indexOf("=");
    if (i < 0) continue;
    const name = pair.slice(0, i).trim();
    if (name in out) continue; // the first one is the most specific
    const raw = pair.slice(i + 1).trim();
    try { out[name] = decodeURIComponent(raw); } catch { out[name] = raw; }
  }
  return out;
}

const server = http.createServer((req, res) => {
  const jar = parse(req.headers.cookie);
  if (req.url === "/login") {
    res.setHeader("Set-Cookie", [
      serialize("user", sign("42"), { maxAge: 3600 }), // add secure: true once you serve HTTPS
      serialize("theme", "dark", { httpOnly: false }), // scripts may read this one
    ]);
    return void res.end();
  }
  const user = unsign(jar.user);
  res.writeHead(user ? 200 : 401).end(user ? `user ${user}, theme ${jar.theme}` : "who are you?");
});
await new Promise<void>((r) => server.listen(0, r));
const base = `http://localhost:${(server.address() as AddressInfo).port}`;

const set = (await fetch(base + "/login")).headers.getSetCookie();
set.forEach((c) => console.log("Set-Cookie:", c));
assert.equal(set.length, 2);
const cookie = set.map((c) => c.split(";")[0]).join("; "); // only name=value goes back
const me = async (c: string) => { const r = await fetch(base + "/me", { headers: { cookie: c } }); return [r.status, await r.text()]; };

assert.deepEqual(await me(cookie), [200, "user 42, theme dark"]);
assert.equal((await me(cookie.replace("user=42", "user=1")))[0], 401); // editing the id breaks the signature
assert.equal((await me("user=42"))[0], 401);
assert.equal((await me(""))[0], 401);
console.log("an edited cookie was rejected");

assert.deepEqual({ ...parse("a=1; b=x%20y; a=2; junk") }, { a: "1", b: "x y" });
assert.ok(!serialize("note", "x; Domain=evil.com").includes("; Domain")); // attribute injection is neutralised
assert.throws(() => serialize("a", "1", { sameSite: "None" }), /requires Secure/);
server.close();
server.closeAllConnections();
