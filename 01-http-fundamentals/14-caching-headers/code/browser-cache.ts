/**
 * A toy HTTP cache that obeys Cache-Control, used first as a browser and then as a CDN.
 * Time is simulated, so nothing has to wait.
 * Run: npx tsx 01-http-fundamentals/14-caching-headers/code/browser-cache.ts
 */
import assert from "node:assert/strict";

type Res = { status: number; body: string; headers: Record<string, string> };
type Req = { url: string; user?: string; etag?: string };
let now = 0; // seconds
let hits: string[] = []; // requests that reached the origin
let cssVersion = 1;

function origin({ url, user, etag }: Req): Res {
  hits.push(url);
  const reply = (cc: string, body: string, tag = `"${body}"`): Res =>
    etag === tag ? { status: 304, body: "", headers: { "cache-control": cc, etag: tag } }
      : { status: 200, body, headers: { "cache-control": cc, etag: tag } };
  if (/\.[0-9a-f]{6}\.js$/.test(url)) return reply("public, max-age=31536000, immutable", "code");
  if (url === "/style.css") return reply("public, max-age=60, stale-while-revalidate=30", `css v${cssVersion}`);
  if (url === "/index.html") return reply("no-cache", "page");
  if (url === "/account") return reply("private, no-cache", `account of ${user}`);
  if (url === "/account-buggy") return reply("max-age=60", `account of ${user}`); // the author forgot "private"
  return reply("no-store", "secret");
}

function directives(h: string): Record<string, string | true> {
  return Object.fromEntries(h.split(",").map((d) => { const [k, v] = d.trim().split("="); return [k, v ?? true]; }));
}

class Cache {
  private store = new Map<string, { res: Res; at: number }>();
  constructor(private shared: boolean) {}

  fetch(req: Req): { body: string; how: string } {
    const e = this.store.get(req.url);
    if (!e) return this.load(req, "miss");
    const cc = directives(e.res.headers["cache-control"]);
    const age = now - e.at;
    const maxAge = Number((this.shared && cc["s-maxage"]) || cc["max-age"] || 0);
    if (!cc["no-cache"] && age < maxAge) return { body: e.res.body, how: "fresh" }; // no request at all
    if (!cc["no-cache"] && age < maxAge + Number(cc["stale-while-revalidate"] ?? 0)) {
      const body = e.res.body;
      this.load({ ...req, etag: e.res.headers.etag }, ""); // a real cache does this in the background
      return { body, how: "stale, refreshing" };
    }
    return this.load({ ...req, etag: e.res.headers.etag }, "replaced");
  }
  private load(req: Req, how: string) {
    const res = origin(req);
    if (res.status === 304) {
      const e = this.store.get(req.url)!;
      e.at = now; // fresh again
      return { body: e.res.body, how: "revalidated (304)" };
    }
    const cc = directives(res.headers["cache-control"]);
    if (!cc["no-store"] && !(this.shared && cc.private)) this.store.set(req.url, { res, at: now });
    return { body: res.body, how };
  }
}

const browser = new Cache(false);
const step = (url: string, cache = browser, user?: string) => {
  const before = hits.length;
  const r = cache.fetch({ url, user });
  console.log(`t=${String(now).padStart(6)}  ${url.padEnd(16)} ${r.how.padEnd(18)} ${hits.length - before} request  → ${r.body}`);
  return r;
};

step("/app.3f9a1c.js");
now = 86_400 * 30;
assert.equal(step("/app.3f9a1c.js").how, "fresh"); // a month later, still no request

now = 0;
step("/style.css");
now = 59;
assert.equal(step("/style.css").how, "fresh");
cssVersion = 2;
now = 70;
assert.equal(step("/style.css").body, "css v1"); // the old copy, immediately
assert.equal(step("/style.css").body, "css v2"); // the next use gets the new one

step("/index.html");
assert.equal(step("/index.html").how, "revalidated (304)");
hits = [];
step("/password");
step("/password");
assert.equal(hits.length, 2); // never stored

console.log("\nThe same rules in a shared cache (CDN):");
const cdn = new Cache(true);
step("/account", cdn, "ada");
assert.equal(step("/account", cdn, "bob").body, "account of bob"); // private was respected
step("/account-buggy", cdn, "ada");
assert.equal(step("/account-buggy", cdn, "bob").body, "account of ada");
console.log("↑ bob sees ada's account: this is what a missing `private` does");
