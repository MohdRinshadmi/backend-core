/**
 * A CDN in miniature: many edges, one shield, one origin. The clock is simulated.
 * Run: npx tsx 05-caching/07-cdn/code/edge.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

// ── The origin: an ordinary web server ──────────────────────────────────
let price = 999;
const seen: string[] = []; // requests that reached the origin
const origin = http.createServer((req, res) => {
  const { pathname } = new URL(req.url!, "http://x");
  seen.push(pathname);
  if (pathname === "/me") return void res.writeHead(200, { "Cache-Control": "private, no-store" }).end(`account of ${req.headers["x-user"]}`);
  if (pathname === "/welcome") // a mistake: public, but with a session cookie
    return void res.writeHead(200, { "Cache-Control": "public, max-age=600", "Set-Cookie": "sid=secret" }).end("hello");
  res.writeHead(200, { "Cache-Control": "public, max-age=5, s-maxage=60, stale-while-revalidate=30", "Cache-Tag": "product-42" }).end(`price ${price}`);
});
await new Promise<void>((r) => origin.listen(0, r));
const base = `http://localhost:${(origin.address() as AddressInfo).port}`;

// ── One caching layer. Edges use the shield as upstream, the shield uses the origin. ──
type Req = { url: string; user?: string };
type Res = { body: string; cacheControl: string; setCookie: boolean; tags: string[]; age: number; cache: string };
type Upstream = (req: Req) => Promise<Res>;
type Entry = { res: Res; storedAt: number; freshFor: number; staleFor: number };
let now = 0; // seconds

const fromOrigin: Upstream = async (req) => {
  const r = await fetch(base + req.url, { headers: req.user ? { "x-user": req.user } : {} });
  return {
    body: await r.text(), cacheControl: r.headers.get("cache-control") ?? "", setCookie: r.headers.has("set-cookie"),
    tags: (r.headers.get("cache-tag") ?? "").split(/,\s*/).filter(Boolean), age: 0, cache: "MISS",
  };
};

/** Only parameters that change the page belong in the key, in a fixed order. */
function cacheKey(url: string): string {
  const u = new URL(url, "http://x");
  const kept = [...u.searchParams].filter(([k]) => ["page", "lang"].includes(k)).sort(([a], [b]) => (a < b ? -1 : 1));
  return u.pathname + "?" + new URLSearchParams(kept);
}
const seconds = (cc: string, name: string) => { const m = new RegExp(`(?:^|[ ,])${name}=(\\d+)`).exec(cc); return m ? Number(m[1]) : undefined; };

class Layer {
  private store = new Map<string, Entry>();
  private flights = new Map<string, Promise<boolean>>(); // resolves to: was it stored?
  constructor(private upstream: Upstream) {}

  async handle(req: Req): Promise<Res> {
    const key = cacheKey(req.url);
    const hit = this.lookup(key);
    if (hit) {
      if (hit.cache === "STALE" && !this.flights.has(key)) this.fill(key, req).catch(() => {}); // refresh in the background
      return hit;
    }
    const flight = this.flights.get(key);
    if (flight) { // someone is already asking for it
      const stored = await flight.catch(() => false);
      // A private response is never shared: then each request goes upstream by itself
      return (stored && this.lookup(key)) || this.upstream(req);
    }
    return this.fill(key, req);
  }
  private lookup(key: string): Res | undefined {
    const e = this.store.get(key);
    if (!e) return;
    const stored = now - e.storedAt, age = e.res.age + stored;
    if (stored < e.freshFor) return { ...e.res, age, cache: "HIT" };
    if (stored < e.freshFor + e.staleFor) return { ...e.res, age, cache: "STALE" };
  }
  private fill(key: string, req: Req): Promise<Res> {
    const response = this.upstream(req);
    const flight = response.then((res) => {
      const ttl = seconds(res.cacheControl, "s-maxage") ?? seconds(res.cacheControl, "max-age") ?? 0;
      const allowed = !/private|no-store/.test(res.cacheControl) && !res.setCookie && ttl > res.age;
      // Time spent in an earlier layer counts as well
      if (allowed) this.store.set(key, { res, storedAt: now, freshFor: ttl - res.age, staleFor: seconds(res.cacheControl, "stale-while-revalidate") ?? 0 });
      return allowed;
    });
    this.flights.set(key, flight);
    flight.catch(() => {}).finally(() => this.flights.delete(key));
    return response;
  }
  purgeTag(tag: string) {
    for (const [k, e] of this.store) if (e.res.tags.includes(tag)) this.store.delete(k);
  }
}
const requestsToOrigin = async (fn: () => Promise<unknown>) => { const before = seen.length; await fn(); return seen.length - before; };
const page = (url: string) => ({ url });

// 1. Fifty cities miss at the same moment
const lonely = Array.from({ length: 50 }, () => new Layer(fromOrigin));
const without = await requestsToOrigin(() => Promise.all(lonely.map((e) => e.handle(page("/p/42")))));
const shield = new Layer(fromOrigin);
const edges = Array.from({ length: 50 }, () => new Layer((r) => shield.handle(r)));
const withShield = await requestsToOrigin(() => Promise.all(edges.map((e) => e.handle(page("/p/42")))));
console.log(`50 edges miss at once: ${without} requests to the origin without a shield, ${withShield} with one`);
assert.deepEqual([without, withShield], [50, 1]);

// 2. Tracking parameters do not create new entries
const [kochi, oslo] = edges;
const tracked = await requestsToOrigin(async () => {
  for (const q of ["?utm_source=mail", "?utm_source=ad&fbclid=9", "?"]) assert.equal((await kochi.handle(page("/p/42" + q))).cache, "HIT");
});
assert.equal(tracked, 0);
console.log("three tracking links, all answered by the same entry");

// 3. Personal responses are never stored or shared, even when requested at the same time
const [ada, bob] = await Promise.all(["ada", "bob"].map((user) => kochi.handle({ url: "/me", user })));
assert.deepEqual([ada.body, bob.body], ["account of ada", "account of bob"]);
assert.equal(await requestsToOrigin(async () => { for (let i = 0; i < 3; i++) await kochi.handle(page("/welcome")); }), 3); // Set-Cookie
console.log("private pages and pages with Set-Cookie were passed through, not stored");

// 4. Past s-maxage: the old page at once, the new one in the background
price = 899;
now = 70;
const stale = await oslo.handle(page("/p/42"));
assert.deepEqual([stale.cache, stale.body, stale.age], ["STALE", "price 999", 70]);
// The shield is stale as well, so the refresh passes through it twice before the new price arrives
for (let i = 0; i < 4 && (await oslo.handle(page("/p/42"))).body !== "price 899"; i++) await new Promise((r) => setTimeout(r, 30));
assert.equal((await oslo.handle(page("/p/42"))).body, "price 899");
console.log("after expiry: the visitor got the old price at once, and the next ones the new price");

// 5. An urgent correction: purge by tag, from the inside out
price = 1;
shield.purgeTag("product-42"); // first the shield, or the edges would refill from its old copy
edges.forEach((e) => e.purgeTag("product-42"));
assert.equal(await requestsToOrigin(() => Promise.all(edges.map((e) => e.handle(page("/p/42"))))), 1);
assert.equal((await kochi.handle(page("/p/42"))).body, "price 1");
console.log("purged by tag: all 50 edges are correct after one request to the origin");
origin.close();
origin.closeAllConnections();
