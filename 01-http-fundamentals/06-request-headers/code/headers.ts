/**
 * Reading request headers correctly, including hostile ones.
 * Run: npx tsx 01-http-fundamentals/06-request-headers/code/headers.ts
 */
import http from "node:http";
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";

/** Best type we offer for this Accept header, or null (→ 406). */
export function negotiate(accept: string | undefined, offered: string[]): string | null {
  if (!accept) return offered[0];
  const wanted = accept.split(",").map((part) => {
    const [type, ...params] = part.trim().split(";").map((s) => s.trim());
    const q = params.find((p) => p.startsWith("q="));
    return { type, q: q ? Number(q.slice(2)) : 1 };
  }).filter((w) => w.q > 0).sort((a, b) => b.q - a.q);
  for (const { type } of wanted)
    for (const o of offered)
      if (type === o || type === "*/*" || (type.endsWith("/*") && o.startsWith(type.slice(0, -1)))) return o;
  return null;
}

/** Each proxy appends what it saw, so skip our own proxies from the right. */
export function clientIp(xff: string | undefined, socketIp: string, trustedProxies: number): string {
  const chain = [...(xff ? xff.split(",").map((s) => s.trim()) : []), socketIp];
  return chain[Math.max(0, chain.length - 1 - trustedProxies)];
}

const offered = ["application/json", "text/csv"];
assert.equal(negotiate("text/csv", offered), "text/csv");
assert.equal(negotiate("text/html, text/csv;q=0.8, */*;q=0.1", offered), "text/csv");
assert.equal(negotiate("*/*", offered), "application/json");
assert.equal(negotiate(undefined, offered), "application/json");
assert.equal(negotiate("image/png", offered), null);
console.log("negotiation ok");

// client 203.0.113.9 → our load balancer 10.0.0.2 → app
assert.equal(clientIp("203.0.113.9", "10.0.0.2", 1), "203.0.113.9");
// The same client tries to pose as 1.2.3.4. The balancer appends the truth after it.
const forged = "1.2.3.4, 203.0.113.9";
assert.equal(clientIp(forged, "10.0.0.2", 1), "203.0.113.9");
assert.equal(forged.split(",")[0], "1.2.3.4"); // what naive code would believe
// No proxy in front: ignore the header completely
assert.equal(clientIp("1.2.3.4", "198.51.100.7", 0), "198.51.100.7");
console.log("a forged X-Forwarded-For was ignored");

// How Node presents headers
const server = http.createServer((req, res) => res.end(JSON.stringify({ h: req.headers, raw: req.rawHeaders })));
await new Promise<void>((r) => server.listen(0, r));
const seen = await new Promise<{ h: Record<string, string>; raw: string[] }>((resolve) => {
  const { port } = server.address() as AddressInfo;
  http.get({ port, headers: { "X-TrAcE": ["1", "2"], Authorization: "Basic " + Buffer.from("ada:secret").toString("base64") } },
    (res) => { let b = ""; res.on("data", (c) => (b += c)).on("end", () => resolve(JSON.parse(b))); });
});
assert.equal(seen.h["x-trace"], "1, 2"); // lowercase name, duplicates joined
assert.ok(seen.raw.includes("X-TrAcE")); // the original spelling is in rawHeaders
const decoded = Buffer.from(seen.h.authorization.split(" ")[1], "base64").toString();
console.log("Basic auth is only encoded, not encrypted:", decoded);
assert.equal(decoded, "ada:secret");
server.close();
