/**
 * How traffic finds pods: a Service balances connections, not requests; DNS with ndots:5 asks many times;
 * Ingress paths match by segment; and a NetworkPolicy turns "allow all" into "deny the rest".
 * Run: npx tsx 11-devops/07-kubernetes-networking/code/networking.ts
 */
import assert from "node:assert/strict";

let seed = 11;
const random = (n: number) => (seed = (seed * 16807) % 2147483647) % n;

// ── 1. kube-proxy picks a pod when a CONNECTION opens. Keep-alive and HTTP/2 then send every request to the same pod ──
function scaleUp(mode: "per connection" | "per connection, max age 60 s" | "per request") {
  const CLIENTS = 30;
  let pods = 3;
  const conn = Array.from({ length: CLIENTS }, () => ({ pod: random(pods), age: random(60) }));
  const counts = new Array<number>(6).fill(0);
  for (let second = 0; second < 600; second++) {
    if (second === 300) pods = 6; // the HPA adds three pods
    for (const c of conn) {
      if (mode === "per connection, max age 60 s" && ++c.age >= 60) { c.pod = random(pods); c.age = 0; } // the server closes old connections
      for (let r = 0; r < 10; r++) { // 10 requests per client per second
        const pod = mode === "per request" ? random(pods) : c.pod;
        if (second >= 420) counts[pod]++; // measure the last three minutes
      }
    }
  }
  const total = counts.reduce((s, n) => s + n, 0);
  return (counts.slice(3).reduce((s, n) => s + n, 0) / total) * 100; // share of the new pods (fair: 50%)
}

// ── 2. DNS inside a pod: search domains and ndots:5. A name with fewer than 5 dots is tried with each suffix first ──
const SEARCH = ["default.svc.cluster.local", "svc.cluster.local", "cluster.local"];
const EXISTS = new Set(["api.default.svc.cluster.local", "payments.billing.svc.cluster.local", "api.stripe.com"]);
function resolve(name: string, ndots = 5) {
  const tries = name.endsWith(".") ? [name.slice(0, -1)]
    : name.split(".").length - 1 >= ndots ? [name, ...SEARCH.map((s) => `${name}.${s}`)]
    : [...SEARCH.map((s) => `${name}.${s}`), name];
  let queries = 0;
  for (const fqdn of tries) { queries += 2; if (EXISTS.has(fqdn)) return { fqdn, queries }; } // an A and an AAAA query each
  return { fqdn: "NXDOMAIN", queries };
}

// ── 3. Ingress: pathType Prefix matches whole path segments. The longest match wins ──
type Rule = { host: string; path: string; type: "Prefix" | "Exact"; service: string };
const rules: Rule[] = [
  { host: "shop.example.com", path: "/", type: "Prefix", service: "web" },
  { host: "shop.example.com", path: "/api", type: "Prefix", service: "api" },
  { host: "shop.example.com", path: "/api/health", type: "Exact", service: "health" },
];
function route(host: string, path: string) {
  const segs = (p: string) => p.split("/").filter(Boolean);
  const matches = rules.filter((r) => r.host === host && (r.type === "Exact" ? r.path === path
    : segs(r.path).every((s, i) => segs(path)[i] === s)));
  return matches.sort((a, b) => (b.type === "Exact" ? 1 : 0) - (a.type === "Exact" ? 1 : 0) || b.path.length - a.path.length)[0]?.service ?? "404 (default backend)";
}

// ── 4. NetworkPolicy: without one, everything may talk to everything. Once a policy selects a pod, all else is denied ──
type Pod = { name: string; labels: Record<string, string> };
type Policy = { selects: Record<string, string>; ingressFrom?: Record<string, string>[]; egressTo?: Record<string, string>[] };
const matches = (p: Pod, sel: Record<string, string>) => Object.entries(sel).every(([k, v]) => p.labels[k] === v);
function allowed(from: Pod, to: Pod, policies: Policy[]) {
  const egress = policies.filter((p) => p.egressTo && matches(from, p.selects));
  const ingress = policies.filter((p) => p.ingressFrom && matches(to, p.selects));
  const egressOk = !egress.length || egress.some((p) => p.egressTo!.some((sel) => matches(to, sel)));
  const ingressOk = !ingress.length || ingress.some((p) => p.ingressFrom!.some((sel) => matches(from, sel)));
  return egressOk && ingressOk;
}

// 1
console.log("3 pods scaled to 6, 30 clients with keep-alive       traffic to the 3 new pods");
const shares = (["per connection", "per connection, max age 60 s", "per request"] as const).map((m) => { const s = scaleUp(m); console.log(`  ${m.padEnd(50)} ${s.toFixed(0)}%`); return s; });
assert.equal(shares[0], 0);
assert.ok(shares[1] > 35 && shares[2] > 45);

// 2
console.log("\nlookup from a pod in namespace default        found as                               DNS queries");
const lookups = ["api", "payments.billing", "api.stripe.com", "api.stripe.com."];
const results = lookups.map((n) => { const r = resolve(n); console.log(`  ${n.padEnd(44)} ${r.fqdn.padEnd(38)} ${r.queries}`); return r.queries; });
assert.deepEqual(results, [2, 4, 8, 2]);
console.log(`  1,000 outgoing calls per second to api.stripe.com without connection reuse: ${(1000 * results[2]).toLocaleString("en")} DNS queries per second`);

// 3
console.log("\nrequest                                 goes to");
const paths = ["/", "/api", "/api/orders/7", "/apiv2/orders", "/api/health", "/api/health/deep"];
for (const p of paths) console.log(`  shop.example.com${p.padEnd(22)} ${route("shop.example.com", p)}`);
assert.deepEqual(paths.map((p) => route("shop.example.com", p)), ["web", "api", "api", "web", "health", "api"]);
assert.equal(route("admin.example.com", "/"), "404 (default backend)");

// 4
const [web, api, db, dns] = [{ name: "web", labels: { app: "web" } }, { name: "api", labels: { app: "api" } }, { name: "db", labels: { app: "db" } }, { name: "coredns", labels: { k8s: "dns" } }];
const steps: [string, Policy[]][] = [
  ["no policies", []],
  ["db: allow ingress only from api", [{ selects: { app: "db" }, ingressFrom: [{ app: "api" }] }]],
  ["+ api: egress only to db", [{ selects: { app: "db" }, ingressFrom: [{ app: "api" }] }, { selects: { app: "api" }, egressTo: [{ app: "db" }] }]],
  ["+ api: egress to db and DNS", [{ selects: { app: "db" }, ingressFrom: [{ app: "api" }] }, { selects: { app: "api" }, egressTo: [{ app: "db" }, { k8s: "dns" }] }]],
];
console.log("\npolicies                              web→db   api→db   api→dns");
const grid = steps.map(([name, pol]) => {
  const row = [allowed(web, db, pol), allowed(api, db, pol), allowed(api, dns, pol)];
  console.log(`  ${name.padEnd(36)}${row.map((ok) => (ok ? "yes" : "no").padEnd(9)).join("")}${name.includes("only to db") ? "← api cannot even look up \"db\"" : ""}`);
  return row;
});
assert.deepEqual(grid, [[true, true, true], [false, true, true], [false, true, false], [false, true, true]]);
