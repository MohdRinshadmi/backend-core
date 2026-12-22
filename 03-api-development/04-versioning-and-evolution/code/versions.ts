/**
 * Date-based versions: the core knows only the newest shape, and small steps translate for older clients.
 * Run: npx tsx 03-api-development/04-versioning-and-evolution/code/versions.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

type Json = Record<string, any>;

/** One entry per breaking change, newest first. `down` undoes exactly that change. */
const CHANGES: { version: string; note: string; down: (order: Json) => Json }[] = [
  {
    version: "2026-06-01",
    note: "total became an object with a currency",
    down: ({ total, ...o }) => ({ ...o, total: total.amount }),
  },
  {
    version: "2026-01-15",
    note: "status 'cancelled' was added; older clients only know open and closed",
    down: (o) => ({ ...o, status: o.status === "open" ? "open" : "closed" }),
  },
  {
    version: "2025-08-01",
    note: "name was renamed to customer_name",
    down: ({ customer_name, ...o }) => ({ ...o, name: customer_name }),
  },
];
const BASE = "2025-01-01";
const LATEST = CHANGES[0].version;
const SUPPORTED = [BASE, ...CHANGES.map((c) => c.version)].sort();

/** Undo every change made after the client's version. ISO dates sort correctly as text. */
const forVersion = (order: Json, version: string) =>
  CHANGES.filter((c) => c.version > version).reduce((o, c) => c.down(o), order);

// The core: one shape, with no mention of versions
const getOrder = (id: string): Json => ({
  id, customer_name: "Ada", status: "cancelled", total: { amount: 4999, currency: "GBP" },
});

const pinned = new Map<string, string>(); // api key → version of its first call
const usage = new Map<string, number>();
const server = http.createServer((req, res) => {
  const key = String(req.headers["x-api-key"]);
  const asked = req.headers["api-version"] as string | undefined;
  if (!pinned.has(key)) pinned.set(key, asked && SUPPORTED.includes(asked) ? asked : LATEST);
  const version = asked ?? pinned.get(key)!;
  if (!SUPPORTED.includes(version))
    return void res.writeHead(400).end(JSON.stringify({ error: "unknown_version", supported: SUPPORTED }));
  usage.set(`${key} ${version}`, (usage.get(`${key} ${version}`) ?? 0) + 1); // you cannot retire what you do not measure
  if (version === BASE) res.setHeader("Sunset", "Wed, 30 Jun 2027 00:00:00 GMT");
  res.writeHead(200, { "Api-Version": version }).end(JSON.stringify(forVersion(getOrder("ord_1"), version)));
});
await new Promise<void>((r) => server.listen(0, r));
const url = `http://localhost:${(server.address() as AddressInfo).port}/`;
const get = async (key: string, version?: string) => {
  const r = await fetch(url, { headers: { "x-api-key": key, ...(version && { "api-version": version }) } });
  return { status: r.status, body: (await r.json()) as Json, sunset: r.headers.get("sunset") };
};

for (const v of SUPPORTED) console.log(v, JSON.stringify((await get("explorer", v)).body));
assert.deepEqual((await get("a", LATEST)).body, getOrder("ord_1"));
const oldest = await get("b", BASE);
assert.deepEqual(oldest.body, { id: "ord_1", status: "closed", total: 4999, name: "Ada" });
assert.ok(oldest.sunset);

// A client that never mentions a version is pinned, so later releases do not change its responses
pinned.set("old-shop", "2025-08-01");
assert.equal((await get("old-shop")).body.total, 4999);
assert.equal((await get("old-shop", LATEST)).body.total.currency, "GBP"); // testing an upgrade before moving
assert.equal((await get("a", "1999-01-01")).status, 400);

console.log("\nstill on old versions:", [...usage.keys()].filter((k) => !k.endsWith(LATEST) && !k.startsWith("explorer")));
server.close();
server.closeAllConnections();
